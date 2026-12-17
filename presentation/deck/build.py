"""Builds presentation/deck/index.html from data below; render to PDF with render.mjs (headless Chrome)."""
import json, pathlib
HERE = pathlib.Path(__file__).parent
D = json.loads((HERE / "data.json").read_text())

def fonts():
    out = []
    for fam, w, sub in [("Unbounded", 600, "cyrillic"), ("Unbounded", 600, "latin"), ("Unbounded", 700, "cyrillic"), ("Unbounded", 700, "latin"),
                        ("Manrope", 400, "cyrillic"), ("Manrope", 400, "latin"), ("Manrope", 600, "cyrillic"), ("Manrope", 600, "latin"), ("Manrope", 700, "cyrillic"), ("Manrope", 700, "latin")]:
        out.append(f"@font-face{{font-family:{fam};font-weight:{w};src:url(fonts/{fam.lower()}-{sub}-{w}-normal.woff2) format('woff2');}}")
    return "\n".join(out)

ORN = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='28' viewBox='0 0 56 28'%3E%3Cg fill='none' stroke='%23f2b705' stroke-width='2.2' stroke-linecap='round'%3E%3Cpath d='M28 24c0-9-7-14-12-11s-3 9 1 8 3-5 0-4'/%3E%3Cpath d='M28 24c0-9 7-14 12-11s3 9-1 8-3-5 0-4'/%3E%3Cpath d='M0 24h8M48 24h8'/%3E%3C/g%3E%3C/svg%3E\")"

CSS = """
@page { size: 1920px 1080px; margin: 0; }
* { box-sizing: border-box; margin: 0; }
body { font-family: Manrope; color: #1b1f3b; background: #f3f4f8; }
.s { width: 1920px; height: 1080px; padding: 96px 120px; position: relative; page-break-after: always; overflow: hidden; background: #f3f4f8; }
.s.dark { background: #1b1f3b; color: #fff; }
.s.dark::after { content: ""; position: absolute; left: 0; right: 0; bottom: 40px; height: 28px; background: ORN 0 0/56px 28px repeat-x; }
h1 { font: 700 88px/1.05 Unbounded; letter-spacing: -1px; }
h2 { font: 600 54px/1.1 Unbounded; margin-bottom: 44px; }
h3 { font: 600 30px/1.2 Unbounded; margin-bottom: 14px; }
p, li { font-size: 30px; line-height: 1.45; }
.muted { color: #4a4f6e; } .dark .muted { color: #c9cbe0; }
.part { position: absolute; top: 44px; right: 120px; font: 600 22px Manrope; color: #4a4f6e; }
.dark .part { color: #c9cbe0; }
.logo { height: 64px; }
.grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 56px; }
.grid3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 36px; }
.card { background: #fff; border-radius: 28px; padding: 36px; box-shadow: inset 0 0 0 2px #dfe1ea; }
.big { font: 700 84px/1 Unbounded; color: #1b1f3b; }
.big.s { color: #f2b705; }
.kpi span { display: block; font-size: 24px; color: #4a4f6e; margin-top: 10px; }
ul { padding-left: 34px; } li { margin: 8px 0; }
table { border-collapse: collapse; width: 100%; font-size: 23px; }
th { text-align: right; font-weight: 700; padding: 10px 12px; border-bottom: 3px solid #1b1f3b; }
td { text-align: right; padding: 9px 12px; border-bottom: 1px solid #dfe1ea; }
th:first-child, td:first-child { text-align: left; }
tr.bad td { color: #c8324b; } tr.ok td:first-child { font-weight: 700; }
.tag { display: inline-block; background: #f2b705; color: #3a2a00; font: 700 24px Unbounded; padding: 8px 16px; border-radius: 10px; transform: rotate(-2deg); }
.flow { display: flex; flex-wrap: nowrap; gap: 12px; align-items: center; font-size: 23px; font-weight: 600; white-space: nowrap; }
.flow b { background: #fff; padding: 14px 20px; border-radius: 16px; box-shadow: inset 0 0 0 2px #1b1f3b; }
.flow i { font-style: normal; color: #4a4f6e; }
.flow b.h { background: #f2b705; box-shadow: none; }
svg text { font-family: Manrope; }
""".replace("ORN", ORN)

def slide(body, cls="", part=""):
    return f'<section class="s {cls}">{f"<div class=part>{part}</div>" if part else ""}{body}</section>'

S = []
S.append(slide(f"""
<img class="logo" src="logo-light.png" alt="docan" style="height:72px"/>
<h1 style="margin-top:140px;max-width:1500px">Витрина по ссылке в био.<br/>Заказ — сразу в Telegram.</h1>
<p class="muted" style="margin-top:48px;font-size:34px">docan.kz · Track B #19 (Linktree / Stan Store), Kazakhstan edition · AI-native production engineering</p>
<p class="muted" style="margin-top:16px;font-size:28px">{D['team']}</p>""", "dark"))

S.append(slide(f"""
<h2>Откуда идея и почему мы её сменили</h2>
<div class="grid2">
 <div class="card"><h3>Было: голосовые созвоны → GitHub Issues</h3>
  <ul><li>3 из 3 «kill-критериев» не прошли</li><li>0 интервью, бесплатный конкурент (Groupthink)</li><li>живой звук двух людей — недели работы</li></ul>
  <p class="muted" style="margin-top:16px">Решение задокументировано: docs/product/pivot.md, issue #18</p></div>
 <div class="card"><h3>Стало: Docan для Instagram-продавцов KZ</h3>
  <ul><li>«Сколько стоит?» в директе вместо заказа</li><li>заказы теряются в переписке</li><li>оплату Kaspi сверяют вручную</li></ul>
  <p class="muted" style="margin-top:16px">Покупатель → docan.kz/shop → «Заказать» → продавцу карточка в Telegram с «Принять / Отклонить»</p></div>
</div>""", part="1 · Продукт"))

S.append(slide(f"""
<h2>Как проверяли спрос — честные цифры</h2>
<div class="grid3">
 <div class="card kpi"><div class="big">{D['interviews']}</div><span>интервью с продавцами по Mom Test</span></div>
 <div class="card kpi"><div class="big">{D['pain']}</div><span>жалоб на Linktree / Taplink / Hipolink разобрано</span></div>
 <div class="card kpi"><div class="big">{D['pricing_clicks']}</div><span>кликов «Забронировать» на тарифы (fake door)</span></div>
</div>
<div class="grid2" style="margin-top:36px">
 <div><h3>Что сказали продавцы</h3><p style="font-size:25px">10 из 15: заказы и оплаты живут в переписке и памяти — забывают, путают, пропускают чек. 5 из 15: двойные продажи из-за ручного учёта. Kaspi — у всех.</p>
 <p style="font-size:25px;margin-top:10px"><b>Опровергнуто:</b> 6 из 15 уже пробовали сайт/бот/форму — покупатели вернулись в директ.</p></div>
 <div><h3>Что сделали в тот же день</h3><p style="font-size:25px">Наличие товара (#110) · ссылка на товар для ответа в директе (#111) · «Оплачено (Kaspi)» (#96).</p>
 <p class="muted" style="font-size:22px;margin-top:10px">Kill-критерии: боль ✅ (5 из 15), обязательство ❌ пока 1 новая витрина из 3 нужных. Прод: {D['shops']} витрин · {D['orders']} заказов · {D['buyers']} покупателей.</p></div>
</div>""", part="1 · Продукт"))

S.append(slide(f"""
<h2>Быстрые итерации и экономика</h2>
<div class="grid2">
 <div><h3>{D['cycles']} циклов «отзыв → выкладка» &lt; 24 ч</h3>
 <ul style="font-size:25px"><li>интервью: платье продали дважды → наличие товара (8 мин)</li><li>оплатили отклонённый заказ → оплата только после «Принять» (TDD)</li><li>окно оплаты не закрылось после Kaspi → сессия Stripe закрывается</li><li>E2E в Chromium нашёл устаревшее наличие → исправлено за 7 мин</li><li>учения: ИИ-дежурный винил релиз → видит ручное выключение</li></ul>
 <p class="muted">Всё в CHANGELOG.md, у каждого — задача, падающий тест, PR</p></div>
 <div class="card"><h3>Юнит-экономика (₸ / мес на активного продавца)</h3>
 <table><tr><th>Продавцов</th><th>Затраты</th><th>ARPU</th><th>Маржа</th></tr>
 <tr><td>1 000</td><td>33</td><td>299</td><td>89 %</td></tr><tr><td>10 000</td><td>16</td><td>299</td><td>95 %</td></tr><tr><td>100 000</td><td>10</td><td>299</td><td>97 %</td></tr></table>
 <p class="muted" style="font-size:22px;margin-top:14px">Сервер — фактический счёт; конверсия 8 % и цены ИИ — допущения. Окупаемость CAC 1–4 мес.</p></div>
</div>""", part="1 · Продукт"))

S.append(slide("""
<h2>Архитектура</h2>
<svg viewBox="0 0 1680 640" width="1680" height="640">
 <defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1b1f3b"/></marker></defs>
 <g font-size="24" font-weight="600" fill="#1b1f3b">
 <rect x="0" y="250" width="230" height="110" rx="20" fill="#fff" stroke="#1b1f3b" stroke-width="3"/><text x="115" y="300" text-anchor="middle">Покупатель /</text><text x="115" y="332" text-anchor="middle">продавец</text>
 <rect x="320" y="250" width="250" height="110" rx="20" fill="#f2b705"/><text x="445" y="298" text-anchor="middle">NGINX Ingress</text><text x="445" y="330" text-anchor="middle" font-weight="400">TLS 1.3 · rate limit</text>
 <rect x="670" y="120" width="250" height="100" rx="20" fill="#fff" stroke="#1b1f3b" stroke-width="3"/><text x="795" y="165" text-anchor="middle">web (Vite)</text><text x="795" y="196" text-anchor="middle" font-weight="400">nginx, 10 KB JS</text>
 <rect x="670" y="390" width="250" height="100" rx="20" fill="#fff" stroke="#1b1f3b" stroke-width="3"/><text x="795" y="435" text-anchor="middle">API (Fastify)</text><text x="795" y="466" text-anchor="middle" font-weight="400">OpenAPI 3.1</text>
 <rect x="1020" y="300" width="230" height="90" rx="20" fill="#fff" stroke="#1b1f3b" stroke-width="3"/><text x="1135" y="352" text-anchor="middle">Redis · BullMQ</text>
 <rect x="1020" y="440" width="230" height="90" rx="20" fill="#fff" stroke="#1b1f3b" stroke-width="3"/><text x="1135" y="480" text-anchor="middle">PgBouncer →</text><text x="1135" y="510" text-anchor="middle">Postgres (CNPG)</text>
 <rect x="1020" y="160" width="230" height="90" rx="20" fill="#fff" stroke="#1b1f3b" stroke-width="3"/><text x="1135" y="212" text-anchor="middle">worker</text>
 <rect x="1360" y="60" width="300" height="250" rx="20" fill="#1b1f3b"/><text x="1510" y="110" text-anchor="middle" fill="#fff">Внешние API</text><text x="1510" y="160" text-anchor="middle" fill="#f2b705">Telegram Bot</text><text x="1510" y="205" text-anchor="middle" fill="#f2b705">Stripe (signed webhooks)</text><text x="1510" y="250" text-anchor="middle" fill="#f2b705">Gemini</text>
 <rect x="1360" y="410" width="300" height="120" rx="20" fill="#e6e8f7"/><text x="1510" y="460" text-anchor="middle">OTel collector →</text><text x="1510" y="492" text-anchor="middle">Grafana LGTM</text>
 </g>
 <g stroke="#1b1f3b" stroke-width="3" fill="none" marker-end="url(#a)">
 <path d="M230 305H315"/><path d="M570 290L665 180"/><path d="M570 320L665 430"/><path d="M920 440H1015"/><path d="M920 455L1015 480"/><path d="M1135 300V255"/><path d="M1250 205H1355"/><path d="M920 405H975V95H1355"/><path d="M1250 470H1355"/>
 </g>
</svg>
<p class="muted" style="font-size:24px">Каждый внешний вызов: таймаут + повторы с jitter + circuit breaker + запасной режим. Вебхуки проверяют подпись и дубли. Заказы идемпотентны, запросы ограничены seller_id (IDOR).</p>""", part="2 · Архитектура и ИИ-процесс"))

S.append(slide(f"""
<h2>AI-native процесс: от телефона до прода</h2>
<div class="flow"><b class="h">Telegram: /dev или голос</b><i>→</i><b>Issue · phone-triggered</b><i>→</i><b>Intake: нужно ли?</b><i>→</i><b>PM: спека</b><i>→</i><b>План</b></div>
<div class="flow" style="margin-top:18px"><i>→</i><b>Dev-агент в ветке</b><i>⇄ ≤3</i><b>QA: lint · types · тесты</b><i>+</i><b class="h">Red-team · Acceptance</b><i>→</i><b>PR + dev.docan.kz</b><i>→</i><b>Approve → прод</b></div>
<div class="grid3" style="margin-top:56px">
 <div class="card"><h3>Спецификации</h3><p style="font-size:24px">PRD, архитектура, модель данных, OpenAPI — единый источник правды. CI падает, если код и контракт разошлись.</p></div>
 <div class="card"><h3>Скиллы</h3><p style="font-size:24px">{D['skills_gh']} с GitHub (TDD, verification, k6, gstack…) + {D['skills_own']} своих: bug→PR, contract change, incident triage.</p></div>
 <div class="card"><h3>Гарантии</h3><p style="font-size:24px">Тесты до кода (TDD), E2E в Chromium на каждый PR, журнал этапов и бюджет $3 на запуск. Gitleaks, Semgrep, Trivy, сложность ≤ 12.</p></div>
</div>
<p style="font-size:22px;margin-top:28px"><b>Честно:</b> 7 реальных запусков с телефона (задача #140, Gemini free, $0). Конвейер прошёл все стадии до QA; один «ложный зелёный» (только миграция) пойман и закрыт → добавили acceptance-проверку. Последний запуск: 3 попытки, тесты не прошли → эскалация человеку. До dev фича с телефона пока не дошла.</p>""", part="2 · Архитектура и ИИ-процесс"))

S.append(slide(f"""
<h2>Демо: одна главная фича</h2>
<div class="grid2" style="align-items:center">
 <div><ol style="padding-left:40px"><li>Покупатель открывает <b>docan.kz/shop</b> с телефона</li><li>«Заказать» → имя, телефон → заказ №N</li><li>Продавцу в Telegram: карточка с «Принять / Отклонить»</li><li>«Принять» → у покупателя статус и кнопка оплаты</li><li>Оплата → продавцу «💳 оплачен»</li></ol></div>
 <div class="card" style="text-align:center"><span class="tag">живое демо</span><p style="margin-top:28px" class="muted">Запасной план: запись экрана demo.mp4</p></div>
</div>""", "dark", part="3 · Демо"))

S.append(slide("""
<h2>Инфраструктура</h2>
<div class="grid2">
 <div><ul style="font-size:26px">
  <li><b>docan.kz</b>, app., api., dev., obs. — PS.kz, DNS в Казахстане</li>
  <li>TLS: Let’s Encrypt через cert-manager, TLS 1.2/1.3, HSTS — <b>SSL Labs A+</b></li>
  <li>VPS PS.kz Алматы 2 vCPU / 8 GB → <b>k3s</b>, Helm, namespaces dev / prod</li>
  <li>GHCR + Trivy (блок CRITICAL), пробы, HPA, PDB, non-root, read-only FS</li>
  <li>Postgres (CloudNativePG) + PgBouncer, Redis; бэкап каждую ночь, восстановление за 4,4 с</li>
  <li>OTel → Grafana LGTM, RED/USE, алерты в Telegram + ИИ-дежурный</li></ul></div>
 <div class="card"><h3>Выкладка</h3><p style="font-size:25px">merge → build → scan → <b>dev</b> (helm --atomic, авто-откат) → smoke → <b>Approve человеком</b> → prod</p>
 <h3 style="margin-top:22px">Учения на проде (Game Day)</h3><p style="font-size:24px">Убили под — 0 ошибок, замена за 4 с. Выключили API — оповещение в Telegram за <b>96 с</b> с диагнозом ИИ, восстановление 7 с.</p>
 <p style="font-size:22px;margin-top:10px" class="muted">Нашли и исправили: бэкапы не создавались; Grafana теряла правила при перезапуске; ИИ ошибался в причине.</p></div>
</div>""", part="4 · Инфраструктура и нагрузка"))

rows = "".join(
    f"<tr class='{'bad' if r['err'] >= 5 else 'ok'}'><td>{r['users']}</td><td>{r['rps']}</td><td>{r['p50']}</td><td>{r['p95']}</td><td>{r['lcp']}</td><td>{r['err']:.1f} %</td><td>{r['cpu']}</td></tr>"
    for r in D["load"])
S.append(slide(f"""
<h2>Нагрузка 1K → 100K пользователей</h2>
<div class="grid2" style="grid-template-columns:1.25fr 1fr">
 <table><tr><th>Пользователей</th><th>RPS</th><th>p50 мс</th><th>p95 мс</th><th>LCP p95</th><th>Ошибки</th><th>CPU узла</th></tr>{rows}</table>
 <div><h3>Узкие места → исправления</h3>
 <p style="font-size:24px"><b>1.</b> Пул соединений к БД и запись клика в каждом запросе → клики в Redis пачками, пулы 5→15/20. <b>10K: p95 3,4 с → 0,28 с.</b></p>
 <p style="font-size:24px;margin-top:14px"><b>2.</b> bcrypt на чистом JS блокировал event loop → нативный scrypt. {D['fix2']}</p>
 <p style="font-size:24px;margin-top:14px"><b>Предел:</b> один узел на 2 ядра. Дальше — горизонтально: больше узлов (см. юнит-экономику).</p></div>
</div>
<p class="muted" style="font-size:20px;margin-top:20px">k6 (протокол, ramping-arrival-rate по закону Литтла, персоны 60/25/10/5) + headless Chromium в каждом уровне. Генератор — GitHub Actions; цель — dev.docan.kz.</p>""", part="4 · Инфраструктура и нагрузка"))

S.append(slide(f"""
<img class="logo" src="logo-light.png" alt="docan"/>
<h1 style="margin-top:120px">Спасибо!</h1>
<p style="margin-top:40px;font-size:34px">docan.kz · dev.docan.kz · obs.docan.kz</p>
<p class="muted" style="font-size:30px">github.com/mjesenuly/docan · @webdocanbot</p>""", "dark"))

html = f"<!doctype html><html lang=ru><head><meta charset=utf-8><style>{fonts()}{CSS}</style></head><body>{''.join(S)}</body></html>"
(HERE / "index.html").write_text(html)
print("slides:", len(S))
