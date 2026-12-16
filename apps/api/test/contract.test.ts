import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import type { Deps } from '../src/app.js';
import { setup, teardown } from './helpers.js';

const spec = JSON.parse(readFileSync(new URL('../../../docs/specs/openapi.yaml', import.meta.url), 'utf8'));
let app: FastifyInstance; let deps: Deps;
beforeAll(async () => { ({ app, deps } = await setup()); });
afterAll(() => teardown(app, deps));

describe('OpenAPI drift gate', () => {
  it('running API routes and openapi.yaml operations match exactly', () => {
    const fromSpec = Object.entries<Record<string, unknown>>(spec.paths)
      .flatMap(([path, methods]) => Object.keys(methods).map((m) => `${m.toUpperCase()} /api/v1${path.replace(/{(\w+)}/g, ':$1')}`))
      .sort();
    expect([...new Set(app.apiRoutes)].sort()).toEqual(fromSpec);
  });
});
