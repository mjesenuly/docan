"""Aggregates k6 + server summaries of all tiers into the markdown table of docs/load-testing/REPORT.md."""
import json, glob, os, sys
TIERS = [("1k", 1000), ("5k", 5000), ("10k", 10000), ("25k", 25000), ("50k", 50000), ("75k", 75000), ("100k", 100000)]
def load(path):
    try: return json.load(open(path))
    except Exception: return None
def m(d, metric, stat):
    try: return d["metrics"][metric]["values"][stat]
    except Exception: return None
def f(v, digits=0, scale=1.0, suffix=""):
    return "—" if v in (None, "null") else f"{float(v) * scale:.{digits}f}{suffix}"
rows = []
for tier, users in TIERS:
    d = next((load(p) for p in glob.glob(f"artifacts/**/summary-{tier}.json", recursive=True)), None)
    b = next((load(p) for p in glob.glob(f"artifacts/**/browser-{tier}.json", recursive=True)), None)
    s = next((load(p) for p in glob.glob(f"artifacts/**/server-{tier}.json", recursive=True)), None) or {}
    if not d: rows.append(f"| {users:,} | not run | | | | | | | | | | | |"); continue
    vus = m(d, "vus_max", "max")
    rows.append("| " + " | ".join([
        f"{users:,}", f"{int(vus or 0)} + {int(m(b, 'vus_max', 'max') or 0) if b else 0}",
        f(m(d, "http_reqs", "rate"), 1), f(m(d, "http_req_duration", "p(50)")), f(m(d, "http_req_duration", "p(95)")), f(m(d, "http_req_duration", "p(99)")),
        f(m(b, "browser_web_vital_lcp", "p(95)")) if b else "—", f(m(b, "browser_web_vital_fcp", "p(95)")) if b else "—",
        f(m(d, "http_req_failed", "rate"), 2, 100, " %"),
        f(s.get("pg_cpu_max"), 2) + " / " + f(s.get("pg_backends_max")), f(s.get("pgbouncer_waiting_max")),
        f(s.get("api_replicas_max")), f(s.get("node_cpu_max"), 2)]) + " |")
header = ("| Target users | VUs (protocol + browser) | Achieved RPS | p50 ms | p95 ms | p99 ms | LCP p95 ms | FCP p95 ms | Errors | "
          "DB CPU cores / connections | PgBouncer waiting | API pods (HPA) | Node CPU cores (of 2) |\n|" + "---|" * 13)
out = header + "\n" + "\n".join(rows) + "\n"
open("tiers.md", "w").write(out); print(out)
