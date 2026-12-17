import { api } from '../api';
import { esc, kzt, LOGO } from '../html';

const TEXT: Record<string, [string, string]> = {
  new: ['Заказ отправлен продавцу', 'Продавец получил его в Telegram и скоро свяжется с вами по телефону.'],
  accepted: ['Продавец принял заказ', 'Можно оплатить картой сейчас или договориться об оплате с продавцом.'],
  declined: ['Продавец отклонил заказ', 'Возможно, товар закончился. Посмотрите другие товары на витрине.'],
  paid: ['Заказ оплачен', 'Спасибо! Продавец уже видит оплату.'],
};

export async function orderPage(root: HTMLElement, token: string) {
  const r = await api.GET('/public/orders/{token}', { params: { path: { token } } });
  if (!r.data) { root.innerHTML = `<header class="top">${LOGO}</header><main class="card narrow"><h2>Заказ не найден</h2><p class="muted">Проверьте ссылку из сообщения.</p></main>`; return; }
  const o = r.data;
  const [title, hint] = TEXT[o.status] ?? ['', ''];
  root.innerHTML = `
  <header class="top">${LOGO}</header>
  <main class="card status-card">
    <span class="chip ${esc(o.status)}">Заказ №${o.number} · ${esc(o.productTitle)} × ${o.quantity} · ${kzt(o.amountKzt)}</span>
    <p class="state">${title}</p>
    <p class="muted">${hint}</p>
    ${o.status === 'accepted' ? '<button class="btn saffron" id="pay">Оплатить картой</button><p class="error" id="pay-err"></p>' : ''}
    ${o.status === 'new' ? '<p class="muted">Оплата откроется здесь, когда продавец подтвердит заказ.</p>' : ''}
    <p class="muted">Сохраните эту страницу: статус обновляется сам.</p>
  </main>`;
  root.querySelector('#pay')?.addEventListener('click', async () => {
    const c = await api.POST('/public/orders/{token}/checkout', { params: { path: { token } } });
    if (c.data) location.href = c.data.url;
    else root.querySelector('#pay-err')!.textContent = 'Оплата картой сейчас недоступна. Договоритесь об оплате с продавцом.';
  });
  if (o.status === 'new') setTimeout(() => { if (location.pathname.endsWith(token)) void orderPage(root, token); }, 10_000);
}
