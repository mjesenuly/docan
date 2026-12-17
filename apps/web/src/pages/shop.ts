import { api, utm } from '../api';
import { $, esc, ICON_GRID, ICON_LIST, kzt, productPic, safeUrl, shopAvatar, store } from '../html';
import { go } from '../router';
import { attachValidation, normalizeKzPhone, prettyPhone, rules, showServerFieldError } from '../validate';

type View = 'grid' | 'list';

export async function shop(root: HTMLElement, handle: string, linkedProductId?: string) {
  const r = await api.GET('/public/shops/{handle}', { params: { path: { handle } } });
  if (!r.data) {
    root.innerHTML = `<main class="card narrow"><h2>Такой витрины нет</h2><p class="muted">Проверьте адрес: docan.kz/${esc(handle)}</p><a class="btn" href="/">Создать свою витрину</a></main>`;
    return;
  }
  const s = r.data;
  document.title = `${s.displayName} — заказать на Docan`;
  const track = (target: string) => void api.POST('/public/shops/{handle}/clicks', { params: { path: { handle } }, body: { target, ...utm() } });
  track('view');
  let view: View = store.get('docan:view') === 'list' ? 'list' : 'grid';

  root.innerHTML = `
  <main class="shop">
    <div class="band" aria-hidden="true"></div>
    <header class="shop-head">
      ${shopAvatar(s.displayName, s.avatarUrl)}
      <h1>${esc(s.displayName)}</h1>
      ${s.bio ? `<p>${esc(s.bio)}</p>` : ''}
    </header>
    ${s.links.length ? `<nav class="links">${s.links.map((l) => `<a href="${esc(safeUrl(l.url))}" rel="noopener nofollow" target="_blank" data-link="${esc(l.id)}">${esc(l.title)}</a>`).join('')}</nav>` : ''}
    ${s.products.length ? `
    <div class="toolbar">
      <input id="q" type="search" placeholder="Найти товар" aria-label="Поиск по товарам" />
      <div class="seg" role="group" aria-label="Вид товаров">
        <button type="button" data-view="grid" aria-label="Плиткой">${ICON_GRID}</button>
        <button type="button" data-view="list" aria-label="Списком">${ICON_LIST}</button>
      </div>
    </div>` : ''}
    <section id="products" class="products ${view}" aria-live="polite"></section>
    <a class="made" href="/?ref=${esc(s.handle)}&utm_source=shop_footer">Сделано на Docan — создайте свою витрину</a>
  </main>
  <dialog id="dlg" aria-labelledby="dlg-title">
    <form id="f" class="sheet">
      <div class="what"><div class="pic" id="dlg-pic"></div><div><h3 id="dlg-title"></h3><div class="muted" id="dlg-price"></div></div></div>
      <label>Ваше имя<input name="buyerName" maxlength="80" autocomplete="name" /></label>
      <label>Телефон для связи<input name="buyerPhone" type="tel" inputmode="tel" placeholder="+7 7__ ___ __ __" autocomplete="tel" /></label>
      <label>Количество</label>
      <div class="stepper"><button type="button" id="minus" aria-label="Меньше">−</button><output id="qty">1</output><button type="button" id="plus" aria-label="Больше">+</button></div>
      <div class="total"><span>Итого</span><b id="total"></b></div>
      <p class="error" id="err"></p>
      <button class="btn saffron" type="submit" id="send">Отправить заказ</button>
      <button class="btn ghost" type="button" id="close">Отмена</button>
    </form>
  </dialog>`;

  const list = $('#products', root);
  const render = (q = '') => {
    const needle = q.trim().toLowerCase();
    const items = s.products.filter((p) => !needle || p.title.toLowerCase().includes(needle) || p.description.toLowerCase().includes(needle));
    list.className = `products ${view}`;
    list.innerHTML = items.map((p) => `
      <article class="product">
        <div class="pic">${productPic(p.title, p.imageUrl)}<span class="tag">${kzt(p.priceKzt)}</span></div>
        <div class="body">
          <h3>${esc(p.title)}</h3>
          <span class="price-l">${kzt(p.priceKzt)}</span>
          ${p.description ? `<p class="desc">${esc(p.description)}</p>` : ''}
          ${p.inStock
            ? `${p.stock !== null && p.stock <= 3 ? `<span class="stock-left">Осталось ${p.stock} шт.</span>` : ''}<button class="btn sm" data-order="${esc(p.id)}">Заказать</button>`
            : '<span class="soldout">Нет в наличии</span>'}
        </div>
      </article>`).join('') || `<p class="none">${s.products.length ? 'Ничего не нашлось. Попробуйте другое слово.' : 'Скоро здесь появятся товары.'}</p>`;
    root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
  };
  render();
  root.querySelector<HTMLInputElement>('#q')?.addEventListener('input', (e) => render((e.target as HTMLInputElement).value));
  root.querySelectorAll<HTMLButtonElement>('[data-view]').forEach((b) => b.addEventListener('click', () => {
    view = b.dataset.view as View;
    store.set('docan:view', view);
    render(root.querySelector<HTMLInputElement>('#q')?.value ?? '');
  }));
  root.querySelectorAll<HTMLAnchorElement>('[data-link]').forEach((a) => a.addEventListener('click', () => track(`link:${a.dataset.link}`)));

  const dlg = $<HTMLDialogElement>('#dlg', root);
  const form = $<HTMLFormElement>('#f', root);
  const validate = attachValidation(form, { buyerName: rules.buyerName!, buyerPhone: rules.buyerPhone! });
  const phoneInput = form.elements.namedItem('buyerPhone') as HTMLInputElement;
  phoneInput.addEventListener('blur', () => { const p = normalizeKzPhone(phoneInput.value); if (p) phoneInput.value = prettyPhone(p); });
  let productId = '';
  let price = 0;
  let qty = 1;
  // One key per opened form: a double tap or retry re-sends the same key, so the server creates one order.
  let idemKey = '';
  const setQty = (n: number) => { qty = Math.min(100, Math.max(1, n)); $('#qty', root).textContent = String(qty); $('#total', root).textContent = kzt(price * qty); };
  list.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-order]');
    if (!b) return;
    const p = s.products.find((x) => x.id === b.dataset.order)!;
    productId = p.id; price = p.priceKzt; idemKey = crypto.randomUUID();
    $('#dlg-title', root).textContent = p.title;
    $('#dlg-price', root).textContent = kzt(p.priceKzt);
    $('#dlg-pic', root).innerHTML = productPic(p.title, p.imageUrl, false);
    $('#err', root).textContent = '';
    setQty(1);
    track(`product:${productId}`);
    dlg.showModal();
  });
  $('#minus', root).addEventListener('click', () => setQty(qty - 1));
  $('#plus', root).addEventListener('click', () => setQty(qty + 1));
  $('#close', root).addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  $<HTMLFormElement>('#f', root).addEventListener('submit', async (e) => {
    e.preventDefault();
    const send = $<HTMLButtonElement>('#send', root);
    $('#err', root).textContent = '';
    if (!validate()) return;
    send.disabled = true; send.textContent = 'Отправляем…';
    const d = Object.fromEntries(new FormData(e.target as HTMLFormElement)) as Record<string, string>;
    const res = await api.POST('/public/shops/{handle}/orders', {
      params: { path: { handle }, header: { 'Idempotency-Key': idemKey } },
      body: { productId, buyerName: d.buyerName!, buyerPhone: d.buyerPhone!, quantity: qty },
    });
    send.disabled = false; send.textContent = 'Отправить заказ';
    if (res.data) { dlg.close(); go(`/order/${res.data.token}`); return; }
    if (res.response.status === 400 && showServerFieldError(form, res.error, { buyerName: 'Как к вам обращаться? Минимум 2 буквы', buyerPhone: 'Номер казахстанского мобильного: +7 7XX XXX XX XX', quantity: 'От 1 до 100 штук' })) return;
    $('#err', root).textContent = res.response.status === 429 ? 'Слишком много заказов подряд. Подождите минуту и отправьте снова.'
      : res.response.status === 404 ? 'Этот товар больше недоступен. Обновите страницу.'
      : res.response.status === 409 ? 'Столько этого товара уже нет в наличии. Уменьшите количество или выберите другой товар.'
      : 'Не получилось отправить заказ. Попробуйте ещё раз.';
  });
  // #111: a product link (docan.kz/<shop>/p/<id>) opens that product's order form directly.
  if (linkedProductId) root.querySelector<HTMLButtonElement>(`[data-order="${CSS.escape(linkedProductId)}"]`)?.click();
}
