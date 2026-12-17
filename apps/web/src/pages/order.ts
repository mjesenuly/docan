import { api } from '../api';
import { esc, kzt, LOGO } from '../html';
import { orderView } from '../order-view';


export async function orderPage(root: HTMLElement, token: string) {
  const r = await api.GET('/public/orders/{token}', { params: { path: { token } } });
  if (!r.data) { root.innerHTML = `<header class="top">${LOGO}</header><main class="card narrow"><h2>Заказ не найден</h2><p class="muted">Проверьте ссылку из сообщения.</p></main>`; return; }
  const o = r.data;
  const justPaid = new URLSearchParams(location.search).has('paid');
  const v = orderView(o.status, justPaid);
  root.innerHTML = `
  <header class="top">${LOGO}</header>
  <main class="card status-card">
    <span class="chip ${esc(o.status)}">Заказ №${o.number} · ${esc(o.productTitle)} × ${o.quantity} · ${kzt(o.amountKzt)}</span>
    <p class="state">${v.title}</p>
    <p class="muted">${v.hint}</p>
    ${v.showPay ? '<button class="btn saffron" id="pay">Оплатить картой</button><p class="error" id="pay-err"></p>' : ''}
    ${v.pollMs ? '<p class="muted">Сохраните эту страницу: статус обновляется сам.</p>' : ''}
  </main>`;
  root.querySelector('#pay')?.addEventListener('click', async () => {
    const c = await api.POST('/public/orders/{token}/checkout', { params: { path: { token } } });
    if (c.data) location.href = c.data.url;
    else root.querySelector('#pay-err')!.textContent = 'Оплата картой сейчас недоступна. Договоритесь об оплате с продавцом.';
  });
  if (v.pollMs) {
    const refresh = () => { if (location.pathname.endsWith(token)) void orderPage(root, token); };
    const timer = setTimeout(refresh, v.pollMs);
    // Coming back from another tab (e.g. the Stripe page) shows the current status at once (#105).
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') { clearTimeout(timer); refresh(); }
    }, { once: true });
  }
}
