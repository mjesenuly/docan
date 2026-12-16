import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const api = JSON.parse(readFileSync(new URL('../docs/specs/openapi.yaml', import.meta.url), 'utf8'));
assert.equal(api.openapi, '3.1.0');
const operationIds = new Set();
for (const [path, methods] of Object.entries(api.paths)) {
  for (const operation of Object.values(methods)) {
    assert.ok(operation.operationId && !operationIds.has(operation.operationId), path);
    operationIds.add(operation.operationId);
    const expected = [...path.matchAll(/{(\w+)}/g)].map(match => match[1]).sort();
    const actual = operation.parameters.filter(p => p.in === 'path' && p.required).map(p => p.name).sort();
    assert.deepEqual(actual, expected);
    assert.ok(Object.keys(operation.responses).some(status => /^2\d\d$/.test(status)), path);
  }
}
function checkRefs(value) {
  if (!value || typeof value !== 'object') return;
  if (value.$ref) {
    const [prefix, name] = value.$ref.split('/schemas/');
    assert.equal(prefix, '#/components');
    assert.ok(Object.hasOwn(api.components.schemas, name), name);
  }
  Object.values(value).forEach(checkRefs);
}
checkRefs(api);
console.log(operationIds.size + ' operations checked');
