import { api } from '../api';
import { $, esc, kzt } from '../html';
import { go } from '../router';

const STATUS: Record<string, string> = { new: 'новый', accepted: 'принят', declined: 'отклонён', paid: 'оплачен' };

export async function dashboard(root: HTMLElement) {
  const me = await api.GET('/me');
  if (!me.data) return go('/login');
  const [products, orders, stats] = await Promise.all([api.GET('/me/products'), api.GET('/me/orders'), api.GET('/me/stats')]);
  const m = me.data;
  const shopUrl = `${location.origin}/${m.handle}`;
  root.innerHTML = `
  <header class="top"><a class="logo" href="/">docan</a><nav><a href="/${esc(m.handle)}" target="_blank">Моя витрина ↗</a><a href="#" id="logout">Выйти</a></nav></header>
  <main class="dash">
    <section class="card">
      <h2>Ваша ссылка для Instagram</h2>
      <div class="copy"><code>${esc(shopUrl)}</code><button class="btn sm" id="copy">Копировать</button></div>
      <div class="kpis"><div><b>${stats.data?.clicks7d ?? 0}</b>кликов за 7 дней</div><div><b>${(orders.data ?? []).length}</b>заказов</div></div>
      ${m.telegramConnected ? '<p class="ok">✅ Telegram подключён — заказы приходят в бот</p>' : '<button class="btn" id="tg">Подключить Telegram для заказов</button>'}
    </section>
    <section class="card">
      <h2>Профиль</h2>
      <form id="profile" class="row">
        <label>Название<input name="displayName" value="${esc(m.displayName)}" maxlength="80" /></label>
        <label>Описание<input name="bio" value="${esc(m.bio)}" maxlength="300" /></label>
        <label>Ссылка на оплату Kaspi (необязательно)<input name="kaspiLink" value="${esc(m.kaspiLink ?? '')}" placeholder="https://pay.kaspi.kz/..." /></label>
        <button class="btn ghost" type="submit">Сохранить</button>
      </form>
    </section>
    <section class="card">
      <h2>Товары</h2>
      <form id="add" class="row">
        <label>Название<input name="title" required maxlength="120" /></label>
        <label>Цена, ₸<input name="priceKzt" type="number" min="0" required /></label>
        <label>Фото (ссылка)<input name="imageUrl" type="url" placeholder="https://..." /></label>
        <button class="btn" type="submit">Добавить</button>
      </form>
      <div class="list">${(products.data ?? []).map((p) => `
        <div class="item" data-id="${esc(p.id)}">
          <div><b>${esc(p.title)}</b> · ${kzt(p.priceKzt)}<p class="muted desc">${esc(p.description) || 'Без описания'}</p></div>
          <button class="btn sm ghost" data-ai="${esc(p.id)}">✨ Описание ИИ</button>
        </div>`).join('') || '<p class="muted">Добавьте первый товар</p>'}
      </div>
    </section>
    <section class="card">
      <h2>Заказы</h2>
      <div class="list">${(orders.data ?? []).map((o) => `
        <div class="item"><div><b>#${esc(o.id)} ${esc(o.productTitle)}</b> × ${o.quantity} = ${kzt(o.amountKzt)}
          <p class="muted">${esc(o.buyerName)} · <a href="tel:${esc(o.buyerPhone)}">${esc(o.buyerPhone)}</a> · <span class="tag ${esc(o.status)}">${STATUS[o.status] ?? esc(o.status)}</span></p></div>
          ${o.status === 'new' ? `<span><button class="btn sm" data-acc="${esc(o.id)}">Принять</button> <button class="btn sm ghost" data-dec="${esc(o.id)}">Отклонить</button></span>` : ''}
        </div>`).join('') || '<p class="muted">Заказов пока нет — поставьте ссылку в шапку профиля</p>'}
      </div>
    </section>
  </main>`;

  $('#copy', root).addEventListener('click', () => void navigator.clipboard.writeText(shopUrl));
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
    b.disabled = true; b.textContent = 'Пишу…';
    const id = b.dataset.ai!;
    const r = await api.POST('/me/products/{id}/describe', { params: { path: { id } }, body: {} });
    if (r.data) await api.PATCH('/me/products/{id}', { params: { path: { id } }, body: { description: r.data.text } });
    void dashboard(root);
  }));
  const setStatus = (id: string, status: 'accepted' | 'declined') => api.POST('/me/orders/{id}/status', { params: { path: { id } }, body: { status } }).then(() => dashboard(root));
  root.querySelectorAll<HTMLButtonElement>('[data-acc]').forEach((b) => b.addEventListener('click', () => void setStatus(b.dataset.acc!, 'accepted')));
  root.querySelectorAll<HTMLButtonElement>('[data-dec]').forEach((b) => b.addEventListener('click', () => void setStatus(b.dataset.dec!, 'declined')));
}
