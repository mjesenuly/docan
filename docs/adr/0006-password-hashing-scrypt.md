# ADR 0006 — Native scrypt for passwords

**Status:** accepted (17 Dec 2026) · **Issue:** #84

**Decision.** New hashes use Node's `crypto.scrypt` (N=16384, r=8, p=1, 16-byte salt) in the libuv thread pool; legacy bcrypt hashes verify and are re-hashed on the next login.

**Consequences.** Hashing no longer blocks the event loop (bcryptjs is pure JS on the main thread). Under 25K load: p95 10.4 s → 8.5 s, browser LCP p95 10.0 s → 2.3 s; the remaining limit is node CPU.
