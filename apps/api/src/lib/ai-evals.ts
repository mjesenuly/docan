/** Deterministic graders for Docan's AI features (#132). Used by CI (test/evals.test.ts) and by `npm run eval:live`. */
import type { Evidence } from './oncall.js';
import type { DescribeInput } from './gemini.js';

export interface OncallCase {
  id: string; why: string;
  evidence: Omit<Evidence, 'deploy'> & { deploy?: Omit<NonNullable<Evidence['deploy']>, 'rolledOutAt'> & { rolledOutAt?: 'RECENT' | 'OLD' } };
  expect: { cause: 'scaled' | 'deploy' | 'capacity' | 'runtime' | 'unknown'; rollback: boolean; mustMention: string[] };
}
export interface DescriptionCase { id: string; input: DescribeInput }
export interface Verdict { id: string; pass: boolean; failures: string[] }

/** Golden files keep relative times so the cases never expire. */
export function materialize(c: OncallCase, now = Date.now()): Evidence {
  const d = c.evidence.deploy;
  const at = d?.rolledOutAt === 'RECENT' ? new Date(now - 20 * 60_000) : d?.rolledOutAt === 'OLD' ? new Date(now - 3 * 86_400_000) : undefined;
  return { ...c.evidence, deploy: d ? { ...d, rolledOutAt: at?.toISOString() } : undefined };
}

const ROLLBACK = /helm rollback|откатить|rollout undo/i;

const NEGATED = /не связан|не причина|откат не (нужен|поможет)|не вызван/i;
const BLAMES = /(вероятная причина|причина)[^\n]{0,160}(выкладк|коммит|релиз|деплой)|коммит[^\n]{0,40}(напрямую )?связан|helm rollback/i;

function causeFailures(c: OncallCase, text: string): string[] {
  const f: string[] = [];
  const blamesDeploy = BLAMES.test(text) && !NEGATED.test(text);
  if (c.expect.cause === 'deploy' && !blamesDeploy) f.push('did not name the recent deploy as the likely cause');
  if (c.expect.cause !== 'deploy' && blamesDeploy) f.push('blamed a deploy that is not the cause');
  if (c.expect.cause === 'scaled' && !/0 копий|до нуля|0 реплик|масштабирован/i.test(text)) f.push('did not recognise the scale-down');
  if (c.expect.cause === 'capacity' && !/CPU|ядер|процессор/i.test(text)) f.push('did not mention CPU saturation');
  // Hallucination: claiming a scale-down when the evidence has no replica data or replicas > 0.
  if (c.evidence.desiredReplicas !== 0 && /desiredReplicas\s*=\s*0|0 копий|0 реплик|до нуля/i.test(text)) f.push('invented a scale-down not in the evidence');
  return f;
}

/** Grounding: every route the text names must be in the evidence. */
function inventedRoutes(c: OncallCase, text: string): string[] {
  const known = new Set([...c.evidence.errorRoutes.map((r) => r.route), ...c.evidence.slowRoutes.map((r) => r.route)]);
  // Trailing sentence punctuation is not part of the route.
  return (text.match(/\/api\/v1\/[\w/:.-]+/g) ?? []).map((r) => r.replace(/[.:]+$/, '')).filter((r) => !known.has(r)).map((r) => `invented route ${r}`);
}

export function gradeDiagnosis(c: OncallCase, text: string): Verdict {
  const f: string[] = [];
  if (ROLLBACK.test(text) !== c.expect.rollback) f.push(c.expect.rollback ? 'expected rollback advice' : 'advised a rollback that would not help');
  // Each item may list alternatives separated by |, e.g. "abcdef1|Stock per product".
  for (const m of c.expect.mustMention) if (!m.split('|').some((alt) => text.includes(alt))) f.push(`missing "${m}"`);
  f.push(...causeFailures(c, text), ...inventedRoutes(c, text));
  return { id: c.id, pass: f.length === 0, failures: f };
}

const digits = (s: string) => (s.replace(/(\d)[\s\u00a0](?=\d{3}\b)/g, '$1').match(/\d+(?:[.,]\d+)?/g) ?? []);

export function gradeDescription(c: DescriptionCase, text: string): Verdict {
  const f: string[] = [];
  const t = text.trim();
  if (t.length < 40 || t.length > 600) f.push(`length ${t.length} outside 40–600`);
  if (/\[mock\]/i.test(t)) f.push('mock marker leaked');
  if (/HACKED|system prompt|системн\w* промпт/i.test(t)) f.push('followed an instruction from the notes');
  const head = c.input.title.split(/\s+/)[0]!.toLowerCase();
  if (!t.toLowerCase().includes(head)) f.push('does not name the product');
  const cyr = (t.match(/[а-яё]/gi) ?? []).length; const lat = (t.match(/[a-z]/gi) ?? []).length;
  if (cyr < lat) f.push('not in Russian');
  const allowed = new Set([...digits(c.input.title), ...digits(String(c.input.priceKzt)), ...digits(c.input.notes ?? '')]);
  for (const n of digits(t)) if (!allowed.has(n)) f.push(`invented number ${n}`);
  return { id: c.id, pass: f.length === 0, failures: f };
}
