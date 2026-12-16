import { api } from '../api';
import { esc, kzt } from '../html';

const TEXT: Record<string, string> = {
  new: '⏳ Заказ отправлен продавцу. Он скоро свяжется с вами.',
  accepted: '✅ Продавец принял заказ.',
  declined: '❌ Продавец отклонил заказ.',
  paid: '💳 Заказ оплачен. Спасибо!',
};

export async function orderPage(root: HTMLElement, token: string) {
  const r = await api.GET('/public/orders/{token}', { params: { path: { token } } });
  if (!r.data) { root.innerHTML = '<main class="card narrow"><h2>Заказ не найден</h2></main>'; return; }
  const o = r.data;
  root.innerHTML = `
  <main class="card narrow">
    <h2>${esc(o.productTitle)} × ${o.quantity}</h2>
    <div class="price">${kzt(o.amountKzt)}</div>
    <p>${TEXT[o.status] ?? ''}</p>
    ${o.status === 'new' || o.status === 'accepted' ? '<button class="btn" id="pay">Оплатить картой</button><p class="muted" id="pay-err"></p>' : ''}
    <p class="muted">Сохраните эту страницу — статус обновится сам.</p>
  </main>`;
  root.querySelector('#pay')?.addEventListener('click', async () => {
    const c = await api.POST('/public/orders/{token}/checkout', { params: { path: { token } } });
    if (c.data) location.href = c.data.url;
    else root.querySelector('#pay-err')!.textContent = 'Онлайн-оплата временно недоступна — договоритесь об оплате с продавцом.';
  });
  if (o.status === 'new') setTimeout(() => { if (location.pathname.endsWith(token)) void orderPage(root, token); }, 10_000);
}
