import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const api = JSON.parse(readFileSync(new URL('../../../docs/specs/openapi.yaml',import.meta.url)));
assert.ok(api.security.some(s=>Object.hasOwn(s,'session')));
const draft = '/drafts/{draftId}';
for (const [path,method] of [[draft,'put'],[draft+'/dismiss','post'],[draft+'/approve','post']]) {
  const operation = api.paths[path][method];
  assert.ok(operation.parameters.some(p=>p.in==='header' && p.name==='If-Match' && p.required),path);
  assert.ok(operation.responses['409'],path);
}
const approve = api.paths[draft+'/approve'].post;
assert.equal(approve.responses['202'].content['application/json'].schema.$ref,'#/components/schemas/Publication');
assert.ok(api.paths['/publications/{publicationId}'].get);
assert.ok(api.components.schemas.Publication.properties.state.enum.includes('uncertain'));
console.log('Revision and publication contract checks passed');
