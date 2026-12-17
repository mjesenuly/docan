import { api } from '../api';
import { $, esc, kzt, LOGO, productPic, shopAvatar } from '../html';
import { go } from '../router';
import { shrinkPhoto, uploadPhoto } from '../photo';
import { attachValidation, PHOTO_ERROR, rules, showServerFieldError } from '../validate';

const STATUS: Record<string, string> = { new: 'Новый', accepted: 'Принят · ждёт оплаты', declined: 'Отклонён', paid: 'Оплачен', cancelled: 'Отменён' };

export async function dashboard(root: HTMLElement) {
  const me = await api.GET('/me');
  if (!me.data) return go('/login');
  const [products, orders, stats] = await Promise.all([api.GET('/me/products'), api.GET('/me/orders'), api.GET('/me/stats')]);
  const m = me.data;
  const shopUrl = `${location.origin}/${m.handle}`;
  const ps = products.data ?? [];
  const os = orders.data ?? [];
  const fresh = os.filter((o) => o.status === 'new').length;
  root.innerHTML = `
  <header class="top">${LOGO}<nav><a href="/${esc(m.handle)}" target="_blank" rel="noopener">Открыть витрину</a><a href="#" id="logout">Выйти</a></nav></header>
  <main class="dash">
    <section class="summary">
      <div class="who">
        ${shopAvatar(m.displayName || m.handle, m.avatarUrl, 'avatar sm')}
        <div>
        <h1>${esc(m.displayName || m.handle)}</h1>
        <div class="link"><code>${esc(shopUrl.replace(/^https?:\/\//, ''))}</code><button class="btn sm saffron" id="copy">Скопировать ссылку</button></div>
        <div class="tg-state">${m.telegramConnected ? '✅ Заказы приходят в Telegram' : '<button class="btn sm ghost" id="tg">Подключить Telegram</button>'}</div>
        </div>
      </div>
      <div class="kpis">
        <div><b>${stats.data?.clicks7d ?? 0}</b><span>переходов за 7 дней</span></div>
        <div><b>${fresh}</b><span>новых заказов</span></div>
      </div>
    </section>
    <div class="cols">
      <div>
        <section class="card">
          <h2>Товары</h2>
          <form id="add" class="form-row">
            <label>Название<input name="title" maxlength="120" placeholder="Торт Наполеон" /></label>
            <label>Цена, ₸<input name="priceKzt" inputmode="numeric" placeholder="12000" /></label>
            <label>В наличии, шт.<input name="stock" inputmode="numeric" placeholder="не считать" /></label>
            <div class="wide picker">
              <label class="btn ghost sm" for="photo">Выбрать фото</label>
              <input id="photo" type="file" accept="image/*" class="visually-hidden" />
              <span class="preview" id="preview" aria-live="polite"><span class="muted">Фото с телефона или компьютера, необязательно</span></span>
            </div>
            <p class="error wide" id="add-err"></p>
            <div><button class="btn" type="submit" id="add-btn">Добавить товар</button></div>
          </form>
          <div class="rows">${ps.map((p) => `
            <div class="rowi">
              <div class="thumb">${productPic(p.title, p.imageUrl)}</div>
              <div><b>${esc(p.title)}</b> · ${kzt(p.priceKzt)}
                ${p.stock === null ? '' : p.stock > 0 ? `<span class="chip accepted">В наличии: ${p.stock}</span>` : '<span class="chip declined">Нет в наличии</span>'}
                <p class="muted">${esc(p.description) || 'Описания пока нет'}</p></div>
              <div class="row-acts">
                <label class="btn sm ghost" for="ph-${esc(p.id)}">${p.imageUrl ? 'Сменить фото' : 'Добавить фото'}</label>
                <input id="ph-${esc(p.id)}" type="file" accept="image/*" class="visually-hidden" data-photo="${esc(p.id)}" />
                <button class="btn sm ghost" data-ai="${esc(p.id)}">Описание от ИИ</button>
                <button class="btn sm ghost" data-stock="${esc(p.id)}" data-current="${p.stock ?? ''}">Наличие</button>
                <button class="btn sm ghost" data-link="${esc(p.id)}">Ссылка для директа</button>
              </div>
            </div>`).join('') || '<p class="empty">Добавьте первый товар, и он сразу появится на витрине.</p>'}
          </div>
        </section>
        <section class="card">
          <h2>Профиль витрины</h2>
          <div class="picker">
            ${shopAvatar(m.displayName || m.handle, m.avatarUrl, 'avatar sm')}
            <label class="btn ghost sm" for="shop-photo">${m.avatarUrl ? 'Сменить фото магазина' : 'Добавить фото магазина'}</label>
            <input id="shop-photo" type="file" accept="image/*" class="visually-hidden" />
            ${m.avatarUrl ? '<button class="btn sm ghost" id="shop-photo-rm" type="button">Убрать</button>' : ''}
          </div>
          <p class="error" id="photo-err"></p>
          <form id="profile">
            <label>Название магазина<input name="displayName" value="${esc(m.displayName)}" maxlength="80" /></label>
            <label>Пара слов о магазине<input name="bio" value="${esc(m.bio)}" maxlength="300" placeholder="Домашние торты на заказ, Алматы" /></label>
            <label>Ссылка на оплату Kaspi (необязательно)<input name="kaspiLink" value="${esc(m.kaspiLink ?? '')}" placeholder="https://pay.kaspi.kz/…" /></label>
            <button class="btn ghost" type="submit">Сохранить профиль</button>
          </form>
        </section>
      </div>
      <section class="card">
        <h2>Заказы</h2>
        <div class="rows">${os.map((o) => `
          <div class="order">
            <div class="head"><span>#${o.number} · ${esc(o.productTitle)} × ${o.quantity}</span><span>${kzt(o.amountKzt)}</span></div>
            <div class="muted">${esc(o.buyerName)} · <a href="tel:${esc(o.buyerPhone)}">${esc(o.buyerPhone)}</a></div>
            <div class="acts"><span class="chip ${esc(o.status)}">${STATUS[o.status] ?? esc(o.status)}</span>
              ${o.status === 'new' ? `<button class="btn sm" data-acc="${esc(o.id)}">Принять</button><button class="btn sm ghost" data-dec="${esc(o.id)}">Отклонить</button>` : ''}
              ${o.status === 'accepted' ? `<button class="btn sm" data-paid="${esc(o.id)}">Оплачено (Kaspi)</button><button class="btn sm ghost" data-can="${esc(o.id)}">Отменить</button>` : ''}</div>
          </div>`).join('') || '<p class="empty">Заказов пока нет. Поставьте ссылку на витрину в шапку профиля Instagram.</p>'}
        </div>
      </section>
    </div>
  </main>`;

  $('#copy', root).addEventListener('click', async (e) => {
    await navigator.clipboard.writeText(shopUrl).catch(() => undefined);
    (e.currentTarget as HTMLButtonElement).textContent = 'Ссылка скопирована';
  });
  $('#logout', root).addEventListener('click', async (e) => { e.preventDefault(); await api.POST('/auth/logout'); go('/'); });
  root.querySelector('#tg')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget as HTMLButtonElement;
    btn.disabled = true;
    const r = await api.POST('/me/telegram-link');
    btn.disabled = false;
    if (!r.data) return;
    // Same-tab navigation: a window.open after an await is treated as a popup and blocked on mobile.
    btn.insertAdjacentHTML('afterend', `<p class="muted">Если Telegram не открылся, <a href="${esc(r.data.url)}">нажмите здесь</a> и затем «Старт».</p>`);
    location.href = r.data.url;
  });
  $<HTMLInputElement>('#shop-photo', root).addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const label = root.querySelector<HTMLLabelElement>('label[for="shop-photo"]');
    const bad = PHOTO_ERROR(file);
    if (bad) { $('#photo-err', root).textContent = bad; return; }
    if (label) label.textContent = 'Загружаем…';
    try {
      const avatarUrl = await uploadPhoto(await shrinkPhoto(file, 600));
      await api.PATCH('/me', { body: { avatarUrl } });
      void dashboard(root);
    } catch (err) {
      $('#photo-err', root).textContent = (err as Error).message;
      if (label) label.textContent = 'Выбрать другое фото';
    }
  });
  root.querySelector('#shop-photo-rm')?.addEventListener('click', async () => {
    await api.PATCH('/me', { body: { avatarUrl: null } });
    void dashboard(root);
  });
  $<HTMLFormElement>('#profile', root).addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validateProfile()) return;
    const d = Object.fromEntries(new FormData(e.target as HTMLFormElement)) as Record<string, string>;
    const r = await api.PATCH('/me', { body: { displayName: d.displayName!.trim(), bio: d.bio!.trim(), kaspiLink: d.kaspiLink!.trim() || null } });
    if (r.error && showServerFieldError(profileForm, r.error, fieldMsgs)) return;
    void dashboard(root);
  });
  const addForm = $<HTMLFormElement>('#add', root);
  const validateAdd = attachValidation(addForm, { title: rules.title!, priceKzt: rules.priceKzt!, stock: rules.stock! });
  const profileForm = $<HTMLFormElement>('#profile', root);
  const validateProfile = attachValidation(profileForm, { displayName: rules.displayName!, bio: rules.bio!, kaspiLink: rules.kaspiLink! });
  const fieldMsgs = { title: 'Введите название товара', priceKzt: 'Цена — целое число от 1 ₸', displayName: 'Введите название магазина', bio: 'Не длиннее 300 символов', kaspiLink: 'Ссылка должна начинаться с https://pay.kaspi.kz/ или https://kaspi.kz/' };
  let picked: Blob | null = null;
  $<HTMLInputElement>('#photo', root).addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    $('#add-err', root).textContent = PHOTO_ERROR(file) ?? '';
    if (PHOTO_ERROR(file)) return;
    try {
      picked = await shrinkPhoto(file);
      const reader = new FileReader();
      reader.onload = () => { $('#preview', root).innerHTML = `<img src="${esc(String(reader.result))}" alt="Выбранное фото" />`; };
      reader.readAsDataURL(picked);
    } catch { $('#add-err', root).textContent = 'Не получилось открыть это фото. Выберите другое.'; }
  });
  $<HTMLFormElement>('#add', root).addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $<HTMLButtonElement>('#add-btn', root);
    if (!validateAdd()) return;
    const d = Object.fromEntries(new FormData(e.target as HTMLFormElement)) as Record<string, string>;
    btn.disabled = true; btn.textContent = picked ? 'Загружаем фото…' : 'Добавляем…';
    try {
      const imageUrl = picked ? await uploadPhoto(picked) : undefined;
      const stock = d.stock?.trim() ? Number(d.stock) : null;
      const r = await api.POST('/me/products', { body: { title: d.title!.trim(), priceKzt: Number(d.priceKzt), imageUrl, stock } });
      if (r.error) {
        if (!showServerFieldError(addForm, r.error, fieldMsgs)) $('#add-err', root).textContent = 'Не получилось добавить товар. Попробуйте ещё раз.';
        btn.disabled = false; btn.textContent = 'Добавить товар';
        return;
      }
      void dashboard(root);
    } catch (err) {
      $('#add-err', root).textContent = (err as Error).message;
      btn.disabled = false; btn.textContent = 'Добавить товар';
    }
  });
  root.querySelectorAll<HTMLInputElement>('[data-photo]').forEach((input) => input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    const label = root.querySelector<HTMLLabelElement>(`label[for="${input.id}"]`);
    if (PHOTO_ERROR(file)) { if (label) label.textContent = 'Это не фото'; return; }
    if (label) label.textContent = 'Загружаем…';
    try {
      const imageUrl = await uploadPhoto(await shrinkPhoto(file));
      await api.PATCH('/me/products/{id}', { params: { path: { id: input.dataset.photo! } }, body: { imageUrl } });
      void dashboard(root);
    } catch (err) {
      if (label) label.textContent = (err as Error).message.slice(0, 40);
    }
  }));
  // #110: sellers from the interviews sold one item twice; a stock count blocks the order button at 0. Empty = do not track.
  root.querySelectorAll<HTMLButtonElement>('[data-stock]').forEach((b) => b.addEventListener('click', async () => {
    const answer = prompt('Сколько штук в наличии? Оставьте пустым, чтобы не считать.', b.dataset.current ?? '');
    if (answer === null) return;
    const n = answer.trim() === '' ? null : Number(answer.trim());
    if (n !== null && (!Number.isInteger(n) || n < 0 || n > 100000)) { alert('Введите целое число от 0 до 100 000 или оставьте пустым.'); return; }
    await api.PATCH('/me/products/{id}', { params: { path: { id: b.dataset.stock! } }, body: { stock: n } });
    void dashboard(root);
  }));
  // #111: sellers answer "сколько стоит?" in DMs; one paste of this link opens the product with the order form.
  root.querySelectorAll<HTMLButtonElement>('[data-link]').forEach((b) => b.addEventListener('click', async () => {
    const link = `${shopUrl}/p/${b.dataset.link!}`;
    try { await navigator.clipboard.writeText(link); b.textContent = 'Скопировано ✓'; } catch { prompt('Скопируйте ссылку на товар:', link); }
    setTimeout(() => { b.textContent = 'Ссылка для директа'; }, 2000);
  }));
  root.querySelectorAll<HTMLButtonElement>('[data-ai]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true; b.textContent = 'Пишем описание…';
    const id = b.dataset.ai!;
    const r = await api.POST('/me/products/{id}/describe', { params: { path: { id } }, body: {} });
    if (r.data) await api.PATCH('/me/products/{id}', { params: { path: { id } }, body: { description: r.data.text } });
    void dashboard(root);
  }));
  const decide = (id: string, status: 'accepted' | 'declined' | 'paid' | 'cancelled') => api.POST('/me/orders/{id}/status', { params: { path: { id } }, body: { status } }).then(() => dashboard(root));
  root.querySelectorAll<HTMLButtonElement>('[data-acc]').forEach((b) => b.addEventListener('click', () => void decide(b.dataset.acc!, 'accepted')));
  root.querySelectorAll<HTMLButtonElement>('[data-dec]').forEach((b) => b.addEventListener('click', () => void decide(b.dataset.dec!, 'declined')));
  // #96: close an accepted order — paid outside Docan (Kaspi/cash) or cancelled. Both are final, so cancelling asks first.
  root.querySelectorAll<HTMLButtonElement>('[data-paid]').forEach((b) => b.addEventListener('click', () => void decide(b.dataset.paid!, 'paid')));
  root.querySelectorAll<HTMLButtonElement>('[data-can]').forEach((b) => b.addEventListener('click', () => {
    if (confirm('Отменить заказ? Покупатель увидит, что заказ отменён, и не сможет его оплатить.')) void decide(b.dataset.can!, 'cancelled');
  }));
}
