/**
 * Live AI evals (#132): grades the configured model with the same golden sets and graders as CI.
 * Needs EXTERNAL_MODE=live and GEMINI_API_KEY; never runs in CI (metered API). Usage: npm run eval:live -w apps/api
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { loadConfig } from './config.js';
import { createAi } from './lib/gemini.js';
import { gradeDescription, gradeDiagnosis, materialize, type DescriptionCase, type OncallCase } from './lib/ai-evals.js';
import { aiPrompt } from './lib/oncall.js';

const load = <T>(f: string) => JSON.parse(readFileSync(new URL(`../evals/${f}`, import.meta.url), 'utf8')) as T[];
const cfg = loadConfig();
if (cfg.externalMode !== 'live' || !cfg.geminiApiKey) { process.stderr.write('set EXTERNAL_MODE=live and GEMINI_API_KEY\n'); process.exit(2); }
const ai = createAi(cfg);
const rows: { suite: string; id: string; pass: boolean; ms: number; failures: string[]; text: string }[] = [];

for (const c of load<DescriptionCase>('descriptions.golden.json')) {
  const t0 = Date.now(); const r = await ai.describeProduct(c.input); const ms = Date.now() - t0;
  const v = r.source === 'ai' ? gradeDescription(c, r.text) : { id: c.id, pass: false, failures: ['model unavailable (fallback used)'] };
  rows.push({ suite: 'descriptions', id: c.id, pass: v.pass, ms, failures: v.failures, text: r.text });
}
const url = `https://generativelanguage.googleapis.com/v1beta/models/${cfg.geminiModel}:generateContent`;
for (const c of load<OncallCase>('oncall.golden.json')) {
  const t0 = Date.now();
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': cfg.geminiApiKey },
    body: JSON.stringify({ contents: [{ parts: [{ text: aiPrompt(materialize(c)) }] }], generationConfig: { maxOutputTokens: 1024 } }) });
  const j = await res.json() as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = (j.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
  const v = gradeDiagnosis(c, text);
  rows.push({ suite: 'oncall', id: c.id, pass: v.pass, ms: Date.now() - t0, failures: v.failures, text });
}
const passed = rows.filter((r) => r.pass).length;
const report = { model: cfg.geminiModel, at: new Date().toISOString(), passed, total: rows.length, p95ms: rows.map((r) => r.ms).sort((a, b) => a - b)[Math.floor(rows.length * 0.95) - 1] ?? 0, rows };
writeFileSync(process.env.EVAL_REPORT ?? '/tmp/eval-live-report.json', JSON.stringify(report, null, 2));
for (const r of rows) process.stdout.write(`${r.pass ? 'PASS' : 'FAIL'} ${r.suite}/${r.id} ${r.ms} ms ${r.failures.join('; ')}\n    > ${r.text.replace(/\s+/g, ' ').slice(0, 400)}\n`);
process.stdout.write(`${passed}/${rows.length} passed · model ${cfg.geminiModel}\n`);
process.exit(passed === rows.length ? 0 : 1);
