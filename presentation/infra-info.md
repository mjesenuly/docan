# Docan · Infrastructure — reference for graders (not presented)

```mermaid
flowchart LR
  U[Buyers / sellers] -->|HTTPS| ING[NGINX Ingress · TLS 1.2/1.3 · HSTS · rate limits · headers]
  subgraph VPS[PS.kz Almaty VPS · 2 vCPU / 8 GB · k3s]
    ING --> WEB[web] & API[api ×HPA]
    API --> RED[(Redis)] & PGB[PgBouncer] --> PG[(Postgres · CNPG)]
    RED --> WRK[worker]
    API & WRK & ING --> OTEL[OTel collector] --> LGTM[Grafana LGTM · obs.docan.kz]
    LGTM -->|alerts| ONC[AI on-call]
  end
  WRK --> TG[Telegram] & GEM[Gemini]
  API --> STR[Stripe]
  GHA[GitHub Actions] -->|build · Trivy · helm --atomic| VPS
  ONC --> TG
```

| Requirement | Implementation | Evidence |
|---|---|---|
| `.kz` domain | `docan.kz`, `app.`, `api.`, `dev.`, `obs.` (PS.kz DNS) | DNS zone; README |
| TLS | cert-manager + Let's Encrypt for every host, HTTP→HTTPS, TLS 1.2/1.3, HSTS — **SSL Labs A+** (17 Dec) | `docs/infra/tls-proof.png`, `tls-proof.md` |
| Reverse proxy | NGINX Ingress: host/path routing, per-IP rate limit, body cap, security headers, gzip/brotli | `infra/bootstrap/bootstrap.sh`, `infra/helm/docan/templates/ingress.yaml` |
| Registry + cluster | GHCR + k3s (approved-equivalent pattern: VPS + k3s); dev/prod namespaces | ADR 0002 |
| Containers | multi-stage, non-root numeric UID, read-only root FS, pinned bases from mirror, Trivy blocks CRITICAL (fixed 10 CVEs in bases) | `apps/*/Dockerfile`, `deploy.yml` |
| Kubernetes | startup/liveness/readiness probes, requests/limits, HPA, PDB, preStop drain | `infra/helm/docan` |
| CI/CD | build → scan → dev (`helm --atomic` = auto-rollback) → smoke → **human approval** → prod | `.github/workflows/deploy.yml` |
| Data | CNPG Postgres + PgBouncer, Redis queue/cache, forward-only migrations in an init container, nightly dump; **restore drill: 4.4 s into an isolated Postgres, all tables equal** (the drill found backups were failing — fixed) | ADR 0003, `docs/infra/backup-restore-drill.md` |
| Observability | OTel → LGTM (persistent data); RED + USE dashboards; trace_id in JSON logs; 3 SLO alerts → Telegram + AI on-call | `infra/observability`, `docs/infra/RUNBOOKS.md`, dashboard screenshots in `chaos-gameday.md` and the load report |
| Chaos Game Day | 2 controlled failures on prod: pod kill → 0 failed requests, replacement in 4 s; API down → **phone alert in 96 s** with AI diagnosis, recovery 7 s. Findings fixed: Grafana lost alert rules on restart; AI blamed a deploy (#120). Postmortem of a real incident + runbooks | `docs/infra/chaos-gameday.md`, `postmortem-01.md`, `RUNBOOKS.md` |
| Secrets | cluster Secret entered with `read -s`; GitHub secrets; gitleaks on full history; `.env.example` only | AGENTS.md |
| FinOps | ≈ 30 230 ₸/month idle (server 29 430 ₸ billed + domain); load tests 0 ₸ marginal; scale-out plan; spot strategy | `docs/infra/finops.md`, `unit-economics.md` |

**Known gaps (stated honestly):** single node (no HA; the load limit above 10K users); VPS and DNS created in the PS.kz console (no Terraform provider for PS.kz; cluster and apps are code: `bootstrap.sh` + Helm); no WAF/DDoS service in front (only NGINX rate limits); no automated billing alert (prepaid balance is the cap); SSH key for deploys instead of OIDC (no cloud IAM to federate with); backups on the same VPS (off-site copy is the next step).
