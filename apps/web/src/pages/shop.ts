import { api, utm } from '../api';
import { $, esc, kzt, safeUrl } from '../html';
import { go } from '../router';

export async function shop(root: HTMLElement, handle: string) {
  const r = await api.GET('/public/shops/{handle}', { params: { path: { handle } } });
  if (!r.data) { root.innerHTML = '<main class="card narrow"><h2>Витрина не найдена</h2><a class="btn" href="/">На главную</a></main>'; return; }
  const s = r.data;
  document.title = `${s.displayName} — Docan`;
  const track = (target: string) => void api.POST('/public/shops/{handle}/clicks', { params: { path: { handle } }, body: { target, ...utm() } });
  track('view');
  root.innerHTML = `
  <main class="shop">
    <div class="avatar">${esc(s.displayName.slice(0, 1).toUpperCase())}</div>
    <h1>${esc(s.displayName)}</h1>
    <p class="muted">${esc(s.bio)}</p>
    ${s.links.map((l) => `<a class="link" href="${esc(safeUrl(l.url))}" rel="noopener nofollow" target="_blank" data-link="${esc(l.id)}">${esc(l.title)}</a>`).join('')}
    <div class="products">${s.products.map((p) => `
      <article class="product">
        ${p.imageUrl ? `<img src="${esc(safeUrl(p.imageUrl))}" alt="${esc(p.title)}" loading="lazy" width="320" height="240" />` : ''}
        <h3>${esc(p.title)}</h3><div class="price">${kzt(p.priceKzt)}</div>
        <p class="muted">${esc(p.description)}</p>
        <button class="btn" data-order="${esc(p.id)}">Заказать</button>
      </article>`).join('') || '<p class="muted">Товаров пока нет</p>'}
    </div>
    <dialog id="dlg"><form id="f" method="dialog" class="card">
      <h3 id="dlg-title"></h3>
      <label>Ваше имя<input name="buyerName" required maxlength="80" autocomplete="name" /></label>
      <label>Телефон<input name="buyerPhone" required pattern="\\+?[0-9 ()\\-]{7,20}" placeholder="+7 7__ ___ __ __" autocomplete="tel" /></label>
      <label>Количество<input name="quantity" type="number" min="1" max="100" value="1" required /></label>
      <p class="error" id="err"></p>
      <button class="btn" type="submit" id="send">Отправить заказ</button>
      <button class="btn ghost" type="button" id="close">Отмена</button>
    </form></dialog>
    <a class="made" href="/?ref=${esc(s.handle)}&utm_source=shop_footer">Сделано на Docan — создайте свою витрину</a>
  </main>`;

  const dlg = $<HTMLDialogElement>('#dlg', root);
  let productId = '';
  // One key per opened form: a double tap or retry re-sends the same key, so the server creates one order.
  let idemKey = '';
  root.querySelectorAll<HTMLButtonElement>('[data-order]').forEach((b) => b.addEventListener('click', () => {
    productId = b.dataset.order!;
    idemKey = crypto.randomUUID();
    $('#dlg-title', root).textContent = s.products.find((p) => p.id === productId)?.title ?? '';
    track(`product:${productId}`);
    dlg.showModal();
  }));
  root.querySelectorAll<HTMLAnchorElement>('[data-link]').forEach((a) => a.addEventListener('click', () => track(`link:${a.dataset.link}`)));
  $('#close', root).addEventListener('click', () => dlg.close());
  $<HTMLFormElement>('#f', root).addEventListener('submit', async (e) => {
    e.preventDefault();
    const send = $<HTMLButtonElement>('#send', root);
    send.disabled = true;
    const d = Object.fromEntries(new FormData(e.target as HTMLFormElement)) as Record<string, string>;
    const res = await api.POST('/public/shops/{handle}/orders', {
      params: { path: { handle }, header: { 'Idempotency-Key': idemKey } },
      body: { productId, buyerName: d.buyerName!, buyerPhone: d.buyerPhone!, quantity: Number(d.quantity) },
    });
    send.disabled = false;
    if (res.data) { go(`/order/${res.data.token}`); return; }
    $('#err', root).textContent = res.response.status === 429 ? 'Слишком много заказов, подождите минуту' : 'Проверьте имя и телефон';
  });
}
