import { api } from '../api';
import { esc, LOGO } from '../html';
import { go } from '../router';

const PLANS = [
  { id: 'start', name: 'Старт', price: 'Бесплатно', items: ['Одна витрина', 'До 10 товаров', 'Заказы в Telegram'], cta: 'Создать витрину' },
  { id: 'pro', name: 'Про', price: '2 990 ₸ в месяц', items: ['До 50 товаров', 'Описания товаров от ИИ', 'Оплата картой', 'Статистика кликов'], hot: true, cta: 'Забронировать ранний доступ' },
  { id: 'business', name: 'Бизнес', price: '7 990 ₸ в месяц', items: ['Несколько продавцов', 'Свой домен', 'Поддержка в приоритете'], cta: 'Забронировать ранний доступ' },
];

export function landing(root: HTMLElement) {
  const ref = new URLSearchParams(location.search).get('ref');
  // Referral handle is URL-encoded into an internal path only; navigation goes through the router.
  const signup = ref ? `/signup?ref=${encodeURIComponent(ref)}` : '/signup';
  root.innerHTML = `
  <header class="top">${LOGO}<nav><a href="/login">Войти</a><a class="btn sm" href="${esc(signup)}">Создать витрину</a></nav></header>
  <section class="hero">
    <div>
      <h1>Покупатель заказывает по ссылке в био. Заказ приходит вам в Telegram.</h1>
      <p>Витрина с ценами вместо сотни сообщений «сколько стоит?». Вы получаете заказ с именем и телефоном и одним нажатием принимаете или отклоняете его.</p>
      <div class="actions"><a class="btn saffron" href="${esc(signup)}">Создать витрину бесплатно</a><a class="btn ghost" href="#pricing">Тарифы</a></div>
    </div>
    <div class="phone" aria-label="Пример витрины и уведомления о заказе">
      <div class="screen">
        <div class="mini-band"></div>
        <div class="mini-head"><div class="mini-avatar">А</div><b>Айгерим Торты</b><span class="muted">Алматы, доставка от 2 000 ₸</span></div>
        <div class="mini-grid">
          <div><span class="t0"></span>Медовик · 9 000 ₸</div>
          <div><span class="t3"></span>Наполеон · 12 000 ₸</div>
          <div><span class="t1"></span>Бенто · 6 500 ₸</div>
          <div><span class="t2"></span>Капкейки · 4 800 ₸</div>
        </div>
      </div>
      <div class="bubble"><b>🛍 Новый заказ #42</b>Наполеон × 1 = 12 000 ₸<br/>Дана, +7 701 ••• •• 18<div class="row"><span>Принять</span><span>Отклонить</span></div></div>
    </div>
  </section>
  <section class="how">
    <div><h3>Добавьте товары</h3><p>Фото, название и цена. Описание за вас напишет ИИ.</p></div>
    <div><h3>Поставьте ссылку в био</h3><p>docan.kz/ваш_магазин открывается за секунду, даже на слабом интернете.</p></div>
    <div><h3>Принимайте заказы в Telegram</h3><p>Бот присылает заказ, вы нажимаете «Принять», покупатель видит статус.</p></div>
  </section>
  <section class="plans" id="pricing">
    <h2>Тарифы</h2>
    <div class="plan-row">${PLANS.map((p) => `
      <div class="plan ${p.hot ? 'hot' : ''}">
        <h3>${p.name}</h3><div class="price">${p.price}</div>
        <ul>${p.items.map((i) => `<li>${i}</li>`).join('')}</ul>
        <button class="btn ${p.hot ? 'saffron' : 'ghost'}" data-plan="${p.id}">${p.cta}</button>
      </div>`).join('')}
    </div>
    <p class="muted" id="plan-note" role="status"></p>
  </section>
  <footer class="foot">Docan, Алматы, 2026</footer>`;
  root.querySelectorAll<HTMLButtonElement>('[data-plan]').forEach((b) => b.addEventListener('click', () => {
    const plan = b.dataset.plan!;
    // Fake-door intent signal for the pricing experiment, recorded against the landing seller.
    void api.POST('/public/shops/{handle}/clicks', { params: { path: { handle: 'docan' } }, body: { target: `plan:${plan}`, utmSource: new URLSearchParams(location.search).get('utm_source') ?? undefined } });
    if (plan === 'start') { go(signup); return; }
    document.getElementById('plan-note')!.textContent = 'Записали. Платные тарифы откроются в январе. Создайте витрину сейчас, и за вами останется цена раннего доступа.';
  }));
}
