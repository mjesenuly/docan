# Progressive load-test report

Status: design, no deployed runs observed. Proposed activity window: one hour, one session per active user, mean session 120 seconds, one API request per 10 session seconds. Expected steady-state targets follow Little's Law. Authenticated WebSocket connections, browser interactions and real audio sessions are separate measurements.

| Active users | Sessions/s | Mean concurrent sessions | Protocol request target/s |
|---:|---:|---:|---:|
| 1000 | 0.28 | 33.3 | 3.3 |
| 5000 | 1.39 | 166.7 | 16.7 |
| 10000 | 2.78 | 333.3 | 33.3 |
| 25000 | 6.94 | 833.3 | 83.3 |
| 50000 | 13.89 | 1666.7 | 166.7 |
| 75000 | 20.83 | 2500.0 | 250.0 |
| 100000 | 27.78 | 3333.3 | 333.3 |

These numbers are workload assumptions. No achieved RPS or measured capacity is asserted. Configure browser VUs inside each tier's concurrency budget; reserve a small simultaneous Chromium cohort at all seven tiers. Model persona mix: 60% readers, 25% meeting/thread participants, 10% search users, 5% draft reviewers. Seed distinct permitted identities and drafts, include think time and track reconnects. Use sandbox adapters for transcription, extraction and GitHub during scale runs. Run media-quality probes separately.

For each run capture target and actual browser/protocol VUs, achieved throughput, API p50/p95/p99, LCP/FCP/INP, UI errors, API errors, DB CPU and connections, replicas, generator utilization, recording latency, cost and dashboard export. Record seed, commit, ramp, duration, region, pod resources and timestamp. Tune only after observing a bottleneck and repeat the identical scenario with the same seed.