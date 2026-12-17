# ADR 0002 — k3s on a PS.kz VPS in Almaty instead of a managed cluster

**Status:** accepted (16 Dec 2026) · **Issue:** #23

**Context.** The course targets EKS or an approved equivalent; we had < 24 h, a student budget, a `.kz` domain whose hosting must be in Kazakhstan, and no AWS account. PS.kz offers VPS and a managed Kubernetes in Almaty.

**Decision.** One PS.kz VPS (2 vCPU / 8 GB, Ubuntu 24.04) running **k3s** (Traefik disabled), installed by an idempotent script (`infra/bootstrap/bootstrap.sh`); NGINX Ingress, cert-manager, CloudNativePG; Helm chart with `docan-dev` and `docan-prod` namespaces; images in GHCR; deploys from GitHub Actions over SSH as a restricted `deploy` user.

**Consequences.** + ~41 ₸/h, data in Kazakhstan, same Kubernetes primitives (probes, HPA, PDB). − Single node: no control-plane HA; dev, prod and observability share 2 cores — the load test shows this is the limit above ~10K active users (`docs/load-testing/REPORT.md`). − VPS created in the console (no Terraform provider used). Next step: add nodes or move to PS.kz managed Kubernetes.
