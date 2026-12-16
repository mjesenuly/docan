import { api } from '../api';
import { $, esc, kzt, LOGO, productPic } from '../html';
import { go } from '../router';

const STATUS: Record<string, string> = { new: 'Новый', accepted: 'Принят', declined: 'Отклонён', paid: 'Оплачен' };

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
      <div>
        <h1>${esc(m.displayName || m.handle)}</h1>
        <div class="link"><code>${esc(shopUrl.replace(/^https?:\/\//, ''))}</code><button class="btn sm saffron" id="copy">Скопировать ссылку</button></div>
        <div class="tg-state">${m.telegramConnected ? '✅ Заказы приходят в Telegram' : '<button class="btn sm ghost" id="tg">Подключить Telegram</button>'}</div>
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
            <label>Название<input name="title" required maxlength="120" placeholder="Торт Наполеон" /></label>
            <label>Цена, ₸<input name="priceKzt" type="number" min="0" required inputmode="numeric" placeholder="12000" /></label>
            <label class="wide">Ссылка на фото (необязательно)<input name="imageUrl" type="url" placeholder="https://…" /></label>
            <div><button class="btn" type="submit">Добавить товар</button></div>
          </form>
          <div class="rows">${ps.map((p) => `
            <div class="rowi">
              <div class="thumb">${productPic(p.title, p.imageUrl)}</div>
              <div><b>${esc(p.title)}</b> · ${kzt(p.priceKzt)}<p class="muted">${esc(p.description) || 'Описания пока нет'}</p></div>
              <button class="btn sm ghost" data-ai="${esc(p.id)}">Описание от ИИ</button>
            </div>`).join('') || '<p class="empty">Добавьте первый товар, и он сразу появится на витрине.</p>'}
          </div>
        </section>
        <section class="card">
          <h2>Профиль витрины</h2>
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
            <div class="head"><span>${esc(o.productTitle)} × ${o.quantity}</span><span>${kzt(o.amountKzt)}</span></div>
            <div class="muted">#${esc(o.id)} · ${esc(o.buyerName)} · <a href="tel:${esc(o.buyerPhone)}">${esc(o.buyerPhone)}</a></div>
            <div class="acts"><span class="chip ${esc(o.status)}">${STATUS[o.status] ?? esc(o.status)}</span>
              ${o.status === 'new' ? `<button class="btn sm" data-acc="${esc(o.id)}">Принять</button><button class="btn sm ghost" data-dec="${esc(o.id)}">Отклонить</button>` : ''}</div>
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
  $<HTMLFormElement>('#profile', root).addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target as HTMLFormElement)) as Record<string, string>;
    await api.PATCH('/me', { body: { displayName: d.displayName, bio: d.bio, kaspiLink: d.kaspiLink || null } });
    void dashboard(root);
  });
  $<HTMLFormElement>('#add', root).addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target as HTMLFormElement)) as Record<string, string>;
    await api.POST('/me/products', { body: { title: d.title!, priceKzt: Number(d.priceKzt), imageUrl: d.imageUrl || undefined } });
    void dashboard(root);
  });
  root.querySelectorAll<HTMLButtonElement>('[data-ai]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true; b.textContent = 'Пишем описание…';
    const id = b.dataset.ai!;
    const r = await api.POST('/me/products/{id}/describe', { params: { path: { id } }, body: {} });
    if (r.data) await api.PATCH('/me/products/{id}', { params: { path: { id } }, body: { description: r.data.text } });
    void dashboard(root);
  }));
  const decide = (id: string, status: 'accepted' | 'declined') => api.POST('/me/orders/{id}/status', { params: { path: { id } }, body: { status } }).then(() => dashboard(root));
  root.querySelectorAll<HTMLButtonElement>('[data-acc]').forEach((b) => b.addEventListener('click', () => void decide(b.dataset.acc!, 'accepted')));
  root.querySelectorAll<HTMLButtonElement>('[data-dec]').forEach((b) => b.addEventListener('click', () => void decide(b.dataset.dec!, 'declined')));
}
