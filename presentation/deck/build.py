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
<h1 style="margin-top:140px;max-width:1500px">A storefront in your bio link.<br/>Orders land straight in Telegram.</h1>
<p class="muted" style="margin-top:48px;font-size:34px">docan.kz · Track B #19 (Linktree / Stan Store), Kazakhstan edition · AI-native production engineering</p>
<p class="muted" style="margin-top:16px;font-size:28px">{D['team']}</p>""", "dark"))

S.append(slide(f"""
<h2>Where the idea came from — and why we pivoted</h2>
<div class="grid2">
 <div class="card"><h3>Before: voice calls → GitHub Issues</h3>
  <ul><li>3 of 3 kill criteria failed</li><li>0 interviews; a free competitor (Groupthink)</li><li>live two-person audio = weeks of work</li></ul>
  <p class="muted" style="margin-top:16px">Decision recorded: docs/product/pivot.md, issue #18</p></div>
 <div class="card"><h3>Now: Docan for Instagram sellers in Kazakhstan</h3>
  <ul><li>“How much?” in DMs instead of an order</li><li>orders get lost in chats</li><li>Kaspi payments checked by hand</li></ul>
  <p class="muted" style="margin-top:16px">Buyer → docan.kz/shop → “Order” → seller gets a Telegram card with Accept / Decline</p></div>
</div>
<h3 style="margin-top:44px">How we validated</h3>
<div class="flow" style="font-size:21px"><b>gstack office-hours</b><i>→</i><b>CEO · design · eng review</b><i>→</i><b class="h">AI: 111 complaints</b><i>→</i><b>Mom Test: 15 interviews</b><i>→</i><b class="h">fake door</b><i>→</i><b>prod metrics</b></div>""", part="1 · Product"))

S.append(slide(f"""
<h2>Demand check — honest numbers</h2>
<div class="grid3">
 <div class="card kpi"><div class="big">{D['interviews']}</div><span>seller interviews (Mom Test)</span></div>
 <div class="card kpi"><div class="big">{D['pain']}</div><span>complaints about Linktree / Taplink / Hipolink analysed</span></div>
 <div class="card kpi"><div class="big">{D['pricing_clicks']}</div><span>“Reserve” clicks on pricing plans (fake door)</span></div>
</div>
<div class="grid2" style="margin-top:36px">
 <div><h3>What sellers told us</h3><p style="font-size:25px">10 of 15: orders and payments live in chats and memory — forgotten, mixed up, receipts missed. 5 of 15: double sales from manual stock. Everyone uses Kaspi.</p>
 <p style="font-size:25px;margin-top:10px"><b>Invalidated:</b> 6 of 15 already tried a site/bot/form — buyers went back to DMs.</p></div>
 <div><h3>Shipped the same day</h3><p style="font-size:25px">Stock per product (#110) · product link to paste in DMs (#111) · “Paid (Kaspi)” button (#96).</p>
 <p class="muted" style="font-size:22px;margin-top:10px">Kill criteria: pain ✅ (5 of 15), commitment ❌ — 1 new shop of the 3 required so far. Prod: {D['shops']} shops · {D['orders']} orders · {D['buyers']} buyers.</p></div>
</div>""", part="1 · Product"))

S.append(slide(f"""
<h2>Fast iteration and unit economics</h2>
<div class="grid2">
 <div><h3>{D['cycles']} feedback → prod cycles, all feedback → production cycles, each &lt; 24 hlt; 24 h</h3>
 <ul style="font-size:25px"><li>interview: a dress sold twice → stock per product (8 min)</li><li>a declined order got paid → pay only after Accept (TDD)</li><li>payment window stayed open after Kaspi → Stripe session expires</li><li>Chromium E2E found stale stock → fixed in 7 min</li><li>drill: AI on-call blamed a release → now detects a manual scale-down</li></ul>
 <p class="muted">All in CHANGELOG.md: each has an issue, a failing test and a PR</p></div>
 <div class="card"><h3>Unit economics (₸ / month per active seller)</h3>
 <table><tr><th>Sellers</th><th>Cost</th><th>ARPU</th><th>Margin</th></tr>
 <tr><td>1 000</td><td>33</td><td>299</td><td>89 %</td></tr><tr><td>10 000</td><td>16</td><td>299</td><td>95 %</td></tr><tr><td>100 000</td><td>10</td><td>299</td><td>97 %</td></tr></table>
 <p class="muted" style="font-size:22px;margin-top:14px">Server cost is the real invoice; 8 % conversion and AI prices are assumptions. CAC payback 1–4 months.</p></div>
</div>""", part="1 · Product"))

S.append(slide("""
<h2>Application architecture</h2>
<svg viewBox="0 0 1680 640" width="1680" height="640">
 <defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1b1f3b"/></marker></defs>
 <g font-size="24" font-weight="600" fill="#1b1f3b">
 <rect x="0" y="250" width="230" height="110" rx="20" fill="#fff" stroke="#1b1f3b" stroke-width="3"/><text x="115" y="300" text-anchor="middle">Buyer /</text><text x="115" y="332" text-anchor="middle">seller</text>
 <rect x="320" y="250" width="250" height="110" rx="20" fill="#f2b705"/><text x="445" y="298" text-anchor="middle">NGINX Ingress</text><text x="445" y="330" text-anchor="middle" font-weight="400">TLS 1.3 · rate limit</text>
 <rect x="670" y="120" width="250" height="100" rx="20" fill="#fff" stroke="#1b1f3b" stroke-width="3"/><text x="795" y="165" text-anchor="middle">web (Vite)</text><text x="795" y="196" text-anchor="middle" font-weight="400">nginx, 10 KB JS</text>
 <rect x="670" y="390" width="250" height="100" rx="20" fill="#fff" stroke="#1b1f3b" stroke-width="3"/><text x="795" y="435" text-anchor="middle">API (Fastify)</text><text x="795" y="466" text-anchor="middle" font-weight="400">OpenAPI 3.1</text>
 <rect x="1020" y="300" width="230" height="90" rx="20" fill="#fff" stroke="#1b1f3b" stroke-width="3"/><text x="1135" y="352" text-anchor="middle">Redis · BullMQ</text>
 <rect x="1020" y="440" width="230" height="90" rx="20" fill="#fff" stroke="#1b1f3b" stroke-width="3"/><text x="1135" y="480" text-anchor="middle">PgBouncer →</text><text x="1135" y="510" text-anchor="middle">Postgres (CNPG)</text>
 <rect x="1020" y="160" width="230" height="90" rx="20" fill="#fff" stroke="#1b1f3b" stroke-width="3"/><text x="1135" y="212" text-anchor="middle">worker</text>
 <rect x="1360" y="60" width="300" height="250" rx="20" fill="#1b1f3b"/><text x="1510" y="110" text-anchor="middle" fill="#fff">External APIs</text><text x="1510" y="160" text-anchor="middle" fill="#f2b705">Telegram Bot</text><text x="1510" y="205" text-anchor="middle" fill="#f2b705">Stripe (signed webhooks)</text><text x="1510" y="250" text-anchor="middle" fill="#f2b705">Gemini</text>
 <rect x="1360" y="410" width="300" height="120" rx="20" fill="#e6e8f7"/><text x="1510" y="460" text-anchor="middle">OTel collector →</text><text x="1510" y="492" text-anchor="middle">Grafana LGTM</text>
 </g>
 <g stroke="#1b1f3b" stroke-width="3" fill="none" marker-end="url(#a)">
 <path d="M230 305H315"/><path d="M570 290L665 180"/><path d="M570 320L665 430"/><path d="M920 440H1015"/><path d="M920 455L1015 480"/><path d="M1135 300V255"/><path d="M1250 205H1355"/><path d="M920 405H975V95H1355"/><path d="M1250 470H1355"/>
 </g>
</svg>
<p class="muted" style="font-size:24px">Every external call: timeout + retries with jitter + circuit breaker + fallback. Webhooks verify signatures and duplicates. Orders are idempotent; queries are scoped by seller_id (IDOR).</p>""", part="2 · Architecture and AI process"))

S.append(slide(f"""
<h2>AI-native pipeline: from phone to production</h2>
<p style="font-size:24px;margin:-8px 0 22px"><b>Order:</b> Specs (PRD, OpenAPI) → Skills (13 + 3 own) → Orchestrator Graph → QA gates → Mobile (Telegram /dev) + CI/CD → dev → Approve → prod</p>
<div class="flow"><b class="h">Telegram: /dev or voice</b><i>→</i><b>Issue · phone-triggered</b><i>→</i><b>Intake: worth it?</b><i>→</i><b>PM: spec</b><i>→</i><b>Plan</b></div>
<div class="flow" style="margin-top:18px"><i>→</i><b>Dev agent on a branch</b><i>⇄ ≤3</i><b>QA: lint · types · tests</b><i>+</i><b class="h">Red-team · Acceptance</b><i>→</i><b>PR + dev.docan.kz</b><i>→</i><b>Approve → prod</b></div>
<div class="grid3" style="margin-top:56px">
 <div class="card"><h3>Specs</h3><p style="font-size:24px">PRD, architecture, data model, OpenAPI — one source of truth. CI fails if code and contract drift apart.</p></div>
 <div class="card"><h3>Skills</h3><p style="font-size:24px">{D['skills_gh']} from GitHub (TDD, verification, k6, gstack…) + {D['skills_own']} of our own: bug→PR, contract change, incident triage.</p></div>
 <div class="card"><h3>Guardrails</h3><p style="font-size:24px">Tests before code (TDD), Chromium E2E on every PR, stage journal and a $3 budget per run. Gitleaks, Semgrep, Trivy, complexity ≤ 12.</p></div>
</div>
<p style="font-size:22px;margin-top:28px"><b>Honestly:</b> 8 real runs from a phone (issue #140, Gemini free tier, $0). The pipeline reached every stage up to QA; one false green (only a migration) was caught and closed → we added an acceptance gate. Last run: 3 attempts, tests failed → escalated to a human. No phone-originated feature has reached dev yet.</p>""", part="2 · Architecture and AI process"))

S.append(slide(f"""
<h2>Demo: the one key feature</h2>
<div class="grid2" style="align-items:center">
 <div><ol style="padding-left:40px"><li>Buyer opens <b>docan.kz/shop</b> on a phone</li><li>“Order” → name, phone → order #N</li><li>Seller gets a Telegram card with Accept / Decline</li><li>Accept → buyer sees the status and a pay button</li><li>Buyer pays via Kaspi → seller taps “Paid (Kaspi)”</li><li>Buyer’s page updates by itself: “Order paid”</li></ol></div>
 <div class="card" style="text-align:center"><span class="tag">live demo</span><img src="demo-qr.svg" alt="QR code to the demo video" style="display:block;width:260px;height:260px;margin:26px auto 10px;background:#fff"/><p style="font-size:24px;color:#4a4f6e">Recorded demo: <a href="https://drive.google.com/drive/folders/1t3jJ9geAi1i79KYaV-0UzrrCeQhgjsSN" style="color:#1b1f3b;font-weight:700">Google Drive · docan demo</a></p></div>
</div>""", "dark", part="3 · Demo"))

S.append(slide("""
<h2>Production infrastructure</h2>
<div style="display:grid;grid-template-columns:1080px 1fr;gap:40px;align-items:start">
<svg viewBox="0 0 1080 700" width="1080" height="700">
 <defs><marker id="b" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto"><path d="M0 0L10 5L0 10z" fill="#1b1f3b"/></marker></defs>
 <g font-size="21" font-weight="600" fill="#1b1f3b">
 <rect x="0" y="20" width="200" height="84" rx="18" fill="#fff" stroke="#1b1f3b" stroke-width="3"/><text x="100" y="56" text-anchor="middle">Buyers,</text><text x="100" y="84" text-anchor="middle">sellers</text>
 <rect x="0" y="150" width="200" height="96" rx="18" fill="#fff" stroke="#1b1f3b" stroke-width="3"/><text x="100" y="186" text-anchor="middle">DNS PS.kz</text><text x="100" y="214" text-anchor="middle" font-weight="400" font-size="18">docan.kz · app · api</text><text x="100" y="236" text-anchor="middle" font-weight="400" font-size="18">dev · obs</text>
 <rect x="0" y="330" width="200" height="160" rx="18" fill="#1b1f3b"/><text x="100" y="368" text-anchor="middle" fill="#fff">GitHub Actions</text><text x="100" y="400" text-anchor="middle" fill="#f2b705" font-weight="400" font-size="18">CI · gitleaks · semgrep</text><text x="100" y="426" text-anchor="middle" fill="#f2b705" font-weight="400" font-size="18">GHCR + Trivy</text><text x="100" y="452" text-anchor="middle" fill="#f2b705" font-weight="400" font-size="18">helm → dev → Approve</text><text x="100" y="476" text-anchor="middle" fill="#f2b705" font-weight="400" font-size="18">→ prod</text>
 <rect x="0" y="560" width="200" height="90" rx="18" fill="#e6e8f7"/><text x="100" y="598" text-anchor="middle">Telegram</text><text x="100" y="626" text-anchor="middle" font-weight="400" font-size="18">alerts + AI on-call</text>
 <rect x="260" y="0" width="815" height="695" rx="26" fill="none" stroke="#1b1f3b" stroke-width="3" stroke-dasharray="10 8"/>
 <text x="290" y="40" font-size="22">VPS PS.kz, Almaty · 2 vCPU / 8 GB · k3s</text>
 <rect x="290" y="62" width="755" height="70" rx="18" fill="#f2b705"/><text x="667" y="94" text-anchor="middle">NGINX Ingress + cert-manager</text><text x="667" y="120" text-anchor="middle" font-weight="400" font-size="18">Let’s Encrypt · TLS 1.2/1.3 · HSTS · rate limit · SSL Labs A+</text>
 <rect x="290" y="170" width="440" height="330" rx="20" fill="#fff" stroke="#1b1f3b" stroke-width="3"/><text x="510" y="204" text-anchor="middle">namespace docan-prod</text>
 <g font-size="19" font-weight="500">
 <rect x="312" y="222" width="190" height="62" rx="12" fill="#f3f4f9"/><text x="407" y="250" text-anchor="middle">web (nginx)</text><text x="407" y="274" text-anchor="middle" font-size="16">HPA · PDB</text>
 <rect x="518" y="222" width="190" height="62" rx="12" fill="#f3f4f9"/><text x="613" y="250" text-anchor="middle">API ×2–4</text><text x="613" y="274" text-anchor="middle" font-size="16">HPA · PDB · probes</text>
 <rect x="312" y="300" width="190" height="62" rx="12" fill="#f3f4f9"/><text x="407" y="337" text-anchor="middle">worker (BullMQ)</text>
 <rect x="518" y="300" width="190" height="62" rx="12" fill="#f3f4f9"/><text x="613" y="337" text-anchor="middle">Redis</text>
 <rect x="312" y="378" width="396" height="62" rx="12" fill="#f3f4f9"/><text x="510" y="406" text-anchor="middle">PgBouncer → Postgres 17 (CloudNativePG)</text><text x="510" y="430" text-anchor="middle" font-size="16">nightly backup · restore in 4.4 s</text>
 <text x="510" y="478" text-anchor="middle" font-size="16">non-root · read-only FS · secrets in a Secret</text>
 </g>
 <rect x="760" y="170" width="285" height="150" rx="20" fill="#fff" stroke="#1b1f3b" stroke-width="3"/><text x="902" y="204" text-anchor="middle">namespace docan-dev</text><text x="902" y="236" text-anchor="middle" font-weight="400" font-size="18">same layout, 1 replica</text><text x="902" y="262" text-anchor="middle" font-weight="400" font-size="18">dev.docan.kz</text><text x="902" y="288" text-anchor="middle" font-weight="400" font-size="18">load-test target</text>
 <rect x="760" y="350" width="285" height="150" rx="20" fill="#e6e8f7"/><text x="902" y="384" text-anchor="middle">observability</text><text x="902" y="416" text-anchor="middle" font-weight="400" font-size="18">OTel collector →</text><text x="902" y="442" text-anchor="middle" font-weight="400" font-size="18">Grafana LGTM (obs.)</text><text x="902" y="468" text-anchor="middle" font-weight="400" font-size="18">RED / USE · alerts</text>
 <rect x="290" y="540" width="755" height="120" rx="20" fill="#fff" stroke="#1b1f3b" stroke-width="3"/><text x="667" y="576" text-anchor="middle">External APIs via the resilience layer</text><text x="667" y="608" text-anchor="middle" font-weight="400" font-size="18">Telegram Bot · Stripe (signed webhooks) · Gemini</text><text x="667" y="636" text-anchor="middle" font-weight="400" font-size="18">timeout · retries with jitter · circuit breaker · fallback</text>
 </g>
 <g stroke="#1b1f3b" stroke-width="3" fill="none" marker-end="url(#b)">
 <path d="M100 104V145"/><path d="M200 70H285"/><path d="M200 410H285"/><path d="M510 132V165"/><path d="M902 132V165"/><path d="M730 420H755"/><path d="M510 500V535"/><path d="M902 500V520H240V605H205"/>
 </g>
</svg>
<div class="card"><h3>Delivery</h3><p style="font-size:23px">merge → build → scan → <b>dev</b> (helm --atomic, auto-rollback) → smoke → <b>human Approve</b> → prod</p>
 <h3 style="margin-top:20px">Game Day in production</h3><p style="font-size:22px">Killed a pod — 0 errors, replaced in 4 s. Took the API down — Telegram alert in <b>96 s</b> with an AI diagnosis, recovery in 7 s.</p>
 <p style="font-size:20px;margin-top:10px" class="muted">Found and fixed: backups were not created; Grafana lost its alert rules; the AI blamed the wrong cause.</p></div>
</div>""", part="4 · Infrastructure and load"))

rows = "".join(
    f"<tr class='{'bad' if r['err'] >= 5 else 'ok'}'><td>{r['users']}</td><td>{r['rps']}</td><td>{r['p50']}</td><td>{r['p95']}</td><td>{r['lcp']}</td><td>{r['err']:.1f} %</td><td>{r['cpu']}</td></tr>"
    for r in D["load"])
S.append(slide(f"""
<h2>Load test: 1K → 100K users</h2>
<div class="grid2" style="grid-template-columns:1.25fr 1fr">
 <table><tr><th>Users</th><th>RPS</th><th>p50 ms</th><th>p95 ms</th><th>LCP p95</th><th>Errors</th><th>Node CPU</th></tr>{rows}</table>
 <div><h3>Bottlenecks → fixes</h3>
 <p style="font-size:24px"><b>1.</b> DB pool and a click write on every request → clicks batched in Redis, pools 5→15/20. <b>10K: p95 3.4 s → 0.28 s.</b></p>
 <p style="font-size:24px;margin-top:14px"><b>2.</b> Pure-JS bcrypt blocked the event loop → native scrypt. {D['fix2']}</p>
 <p style="font-size:24px;margin-top:14px"><b>Limit:</b> one 2-core node. Next step is horizontal: more nodes (see unit economics).</p></div>
</div>
<p class="muted" style="font-size:20px;margin-top:20px">k6 (protocol level, ramping-arrival-rate sized by Little’s law, personas 60/25/10/5) + headless Chromium at every tier. Generator: GitHub Actions; target: dev.docan.kz.</p>""", part="4 · Infrastructure and load"))

S.append(slide(f"""
<img class="logo" src="logo-light.png" alt="docan"/>
<h1 style="margin-top:120px">Thank you!</h1>
<p style="margin-top:40px;font-size:34px">docan.kz · dev.docan.kz · obs.docan.kz</p>
<p class="muted" style="font-size:30px">github.com/mjesenuly/docan · @webdocanbot</p>""", "dark"))

html = f"<!doctype html><html lang=en><head><meta charset=utf-8><style>{fonts()}{CSS}</style></head><body>{''.join(S)}</body></html>"
(HERE / "index.html").write_text(html)
print("slides:", len(S))
