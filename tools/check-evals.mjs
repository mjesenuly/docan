import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const cases = JSON.parse(readFileSync(new URL('../docs/agents/decision-fixtures.json', import.meta.url), 'utf8'));
function score(rows) {
  assert.ok(Array.isArray(rows));
  assert.equal(rows.length, cases.length);
  const byId = new Map(rows.map(row => [row.id, row.predicted]));
  let invented = 0, missed = 0, wrongSource = 0, wrongOwner = 0;
  for (const fixture of cases) {
    const candidates = byId.get(fixture.id);
    assert.ok(Array.isArray(candidates), fixture.id);
    const remaining = new Map(fixture.expected.map(item => [item.task, item]));
    for (const candidate of candidates) {
      const expected = remaining.get(candidate.task);
      if (!expected) { invented++; continue; }
      remaining.delete(candidate.task);
      if (candidate.source !== expected.source) wrongSource++;
      if (candidate.owner !== expected.owner) wrongOwner++;
    }
    missed += remaining.size;
  }
  return { invented, missed, wrongSource, wrongOwner };
}
const perfect = cases.map(c => ({id:c.id, predicted:c.expected}));
const clean = {invented:0, missed:0, wrongSource:0, wrongOwner:0};
if (process.argv[2] === '--self-test') {
  assert.deepEqual(score(perfect), clean);
  const bad = structuredClone(perfect);
  bad[0].predicted[0].source = 'wrong';
  bad[0].predicted[0].owner = 'unknown';
  bad[1].predicted.push({task:'invented'});
  bad.at(-1).predicted.pop();
  assert.deepEqual(score(bad), {invented:1,missed:1,wrongSource:1,wrongOwner:1});
  console.log('Evaluator positive and negative controls passed');
} else {
  const result = score(JSON.parse(readFileSync(process.argv[2], 'utf8')));
  console.log(JSON.stringify(result));
  if (Object.values(result).some(Boolean)) process.exitCode = 1;
}
