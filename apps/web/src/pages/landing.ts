import { api } from '../api';
import { esc } from '../html';

const PLANS = [
  { id: 'start', name: 'Старт', price: 'Бесплатно', items: ['1 витрина', 'до 10 товаров', 'заказы в Telegram'] },
  { id: 'pro', name: 'Про', price: '2 990 ₸ / мес', items: ['до 50 товаров', 'ИИ-описания товаров', 'онлайн-оплата', 'аналитика кликов'], hot: true },
  { id: 'business', name: 'Бизнес', price: '7 990 ₸ / мес', items: ['несколько продавцов', 'свой домен', 'приоритетная поддержка'] },
];

export function landing(root: HTMLElement) {
  const ref = new URLSearchParams(location.search).get('ref');
  root.innerHTML = `
  <header class="top"><a class="logo" href="/">docan</a><nav><a href="/login">Войти</a><a class="btn sm" href="/signup${ref ? `?ref=${esc(ref)}` : ''}">Создать витрину</a></nav></header>
  <section class="hero">
    <h1>Одна ссылка в шапке Instagram — <span>и заказы сразу в Telegram</span></h1>
    <p>Покупатель видит товары и цены, жмёт «Заказать», а вам приходит сообщение с кнопками «Принять» и «Отклонить». Без бесконечного «сколько стоит?» в директе.</p>
    <a class="btn" href="/signup">Создать витрину бесплатно</a>
    <div class="steps"><div><b>1</b>Добавьте товары</div><div><b>2</b>Поставьте ссылку в био</div><div><b>3</b>Получайте заказы в Telegram</div></div>
  </section>
  <section class="plans" id="pricing">
    <h2>Тарифы</h2>
    <div class="grid">${PLANS.map((p) => `
      <div class="plan ${p.hot ? 'hot' : ''}">
        <h3>${p.name}</h3><div class="price">${p.price}</div>
        <ul>${p.items.map((i) => `<li>${i}</li>`).join('')}</ul>
        <button class="btn ${p.hot ? '' : 'ghost'}" data-plan="${p.id}">${p.id === 'start' ? 'Начать' : 'Забронировать ранний доступ'}</button>
      </div>`).join('')}
    </div>
    <p class="muted" id="plan-note"></p>
  </section>
  <footer class="foot">Docan · Алматы · 2026</footer>`;
  root.querySelectorAll<HTMLButtonElement>('[data-plan]').forEach((b) => b.addEventListener('click', () => {
    const plan = b.dataset.plan!;
    // Fake-door intent signal: recorded as a click on the docan landing for the pricing experiment.
    void api.POST('/public/shops/{handle}/clicks', { params: { path: { handle: 'docan' } }, body: { target: `plan:${plan}`, utmSource: new URLSearchParams(location.search).get('utm_source') ?? undefined } });
    if (plan === 'start') { location.href = '/signup'; return; }
    document.getElementById('plan-note')!.textContent = 'Спасибо! Платные тарифы открываются в январе — создайте витрину сейчас, и мы закрепим за вами цену раннего доступа.';
  }));
}
