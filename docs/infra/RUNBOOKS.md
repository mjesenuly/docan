# Runbooks — top 5 failure modes

All commands run on the cluster host (`ssh ubuntu@91.147.93.25`, then `sudo -i` or `export KUBECONFIG=/etc/rancher/k3s/k3s.yaml`).
Dashboards: https://obs.docan.kz → **Docan — RED** and **Docan — USE**. Alerts page the Telegram chats subscribed with `/oncall <code>`; the page already contains the AI on-call diagnosis (top failing route, deployed commit, suggested action).

Read-only snapshot without SSH: GitHub → Actions → **Ops status (read-only)** → Run workflow.

---

## 1. Prod API down (`ProdApiDown`) or 5xx spike right after a deploy (`ProdHigh5xx`)
**Symptoms:** docan.kz shows errors; alert names a deploy younger than 1 h.
1. Confirm: `kubectl -n docan-prod get pods -l app=docan-api` and `kubectl -n docan-prod rollout history deploy/docan-api`.
2. **Roll back first, investigate second:** `helm -n docan-prod history docan` → `helm -n docan-prod rollback docan <previous revision> --wait`.
3. Verify: RED dashboard 5xx back to ~0, `curl -fsS https://docan.kz/api/v1/public/shops/docan`.
4. Open a `bug` issue with the alert text; fix with a failing test first (TDD), ship through dev → approval → prod.

Note: `helm --atomic` already rolls back automatically when new pods never become ready; this runbook covers bad versions that pass readiness.

## 2. Database saturated (PgBouncer clients waiting, p95 up, `ProdSlowP95`)
**Symptoms:** USE dashboard → *PgBouncer waiting clients* > 0 for minutes; p95 > 500 ms on DB-heavy routes.
1. Check pool: `kubectl -n docan-prod logs deploy/docan-pooler --tail=50`, backends: USE → *Postgres backends*.
2. Find slow queries: `kubectl -n docan-prod exec docan-pg-1 -- psql -U postgres app -c "select pid, now()-query_start as age, state, left(query,120) from pg_stat_activity where state<>'idle' order by age desc limit 10;"`
3. Short-term: terminate a runaway query `select pg_terminate_backend(<pid>);`, scale API down if it floods the pool (`kubectl -n docan-prod scale deploy/docan-api --replicas=2`).
4. Long-term: add index / cache, raise `default_pool_size` in `values.yaml` (pooler) only if Postgres CPU has headroom.

## 3. Telegram notifications not arriving
**Symptoms:** orders created, sellers get nothing; worker logs show `notify failed`.
1. `kubectl -n docan-prod logs deploy/docan-worker --tail=100 | grep -i notify`.
2. Telegram reachable? `TG=$(kubectl -n docan-prod get secret docan-secrets -o jsonpath='{.data.TELEGRAM_BOT_TOKEN}'|base64 -d); curl -s https://api.telegram.org/bot$TG/getWebhookInfo; unset TG` — check `last_error_message`.
3. Token revoked → set a new one (never paste it in chat): `read -s TG; kubectl -n docan-prod patch secret docan-secrets --type merge -p "{\"stringData\":{\"TELEGRAM_BOT_TOKEN\":\"$TG\"}}"; kubectl -n docan-prod rollout restart deploy/docan-api deploy/docan-worker; unset TG`.
4. Jobs retry 6× with exponential backoff and the circuit breaker opens after 5 failures; orders are never lost — after recovery failed jobs can be retried from Redis (BullMQ) or sellers see orders in the dashboard.

## 4. Payments failing (Stripe) or "payment for a non-accepted order" warning
1. Stripe dashboard → Developers → Webhooks → endpoint `https://docan.kz/api/v1/webhooks/stripe` → recent deliveries and our HTTP status.
2. `400 bad_signature` → `STRIPE_WEBHOOK_SECRET` mismatch: rotate it in Stripe and patch `docan-secrets` (same pattern as runbook 3).
3. Checkout returns `503 payments_unavailable` → Stripe circuit open; buyers can still arrange payment with the seller; no action unless it persists > 15 min.
4. Telegram "⚠️ оплата по заказу … не был принят": refund in Stripe → Payments → the payment → Refund; payment row stays `refund_required` for audit.

## 5. Certificate or ingress problems (site not reachable over HTTPS)
1. `kubectl get certificate -A` — all `READY=True`? If not: `kubectl describe certificate -n docan-prod docan-tls` and `kubectl -n cert-manager logs deploy/cert-manager --tail=50`.
2. Typical causes: DNS A record changed (check PS.kz zone → `91.147.93.25`), port 80 blocked (HTTP-01 needs it; PS.kz security group "SSH and WWW").
3. Force re-issue: `kubectl -n docan-prod delete secret docan-tls` (cert-manager recreates it).
4. Ingress controller itself: `kubectl -n ingress-nginx get pods`, `kubectl -n ingress-nginx logs deploy/ingress-nginx-controller --tail=50`.

---

### Node-level stall (see postmortem-01)
If **all** pods fail probes at once: `kubectl top node`, `uptime`, `dmesg | tail` on the host. Wait 2–3 min — kubelet restarts what failed. If it repeats, pause deploys (do not approve prod) and check whether two rollouts plus image pulls overlap.
