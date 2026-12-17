# Red → green verification log

Skills applied: **obra/verification-before-completion** (no completion claim without fresh evidence) and **obra/test-driven-development** (a regression test must fail without the fix). Run on 17 Dec 2026 ~01:55 UTC against `main`, local Postgres 16 + Redis.

Procedure: revert only the production line that fixes the bug, run the full API suite, expect failure; restore, run again, expect 34/34.

```
### #31 decision final — baseline
      Tests  34 passed (34)
### #31 fix reverted (decision can flip) — expect RED
   × orders > blocks IDOR: bob cannot see or change alice orders 13ms
   × telegram > links a chat via /start token, notifies on new order and accepts via button 25ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 2 ⎯⎯⎯⎯⎯⎯⎯
      Tests  2 failed | 32 passed (34)
### #31 fix restored — expect GREEN
      Tests  34 passed (34)
### #50 webhook guard reverted (declined order can become paid) — expect RED
   × stripe > regression #50: a payment for a declined order never makes it paid 15ms
⎯⎯⎯⎯⎯⎯⎯ Failed Tests 1 ⎯⎯⎯⎯⎯⎯⎯
      Tests  1 failed | 33 passed (34)
### #50 fix restored — expect GREEN
      Tests  34 passed (34)
```

Result: both regression tests guard their bugs (#31: 2 tests fail without the fix; #50: 1 test fails). The same check is automated in `.claude/skills/docan-bug-to-pr/scripts/redgreen.sh`.
