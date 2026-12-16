import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root = new URL('../../../', import.meta.url);
const cases = JSON.parse(readFileSync(new URL('docs/agents/decision-fixtures.json', root)));
assert.ok(cases.length);
assert.equal(new Set(cases.map(c=>c.id)).size, cases.length);
for (const c of cases) {
  const segments = new Map(c.segments.map(s=>[s.id,s.text]));
  assert.equal(segments.size,c.segments.length,c.id);
  assert.ok([...segments.values()].every(text=>typeof text==='string' && text.trim().length),c.id);
  assert.equal(new Set(c.expected.map(t=>t.task)).size,c.expected.length,c.id);
  for (const task of c.expected) assert.ok(segments.has(task.source),c.id);
}
const script = fileURLToPath(new URL('tools/check-evals.mjs', root));
const result = spawnSync(process.execPath,[script,process.argv[2] || '--self-test'],{stdio:'inherit'});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
