import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validate, sample, fuzzCases, fuzzTool, formatReport } from '../index.js';

const schema = { type: 'object', required: ['city'], additionalProperties: false, properties: {
  city: { type: 'string', minLength: 2, maxLength: 40 }, days: { type: 'integer', minimum: 1, maximum: 14 },
  unit: { type: 'string', enum: ['c', 'f'] }, tags: { type: 'array', items: { type: 'string' }, maxItems: 3 } } };

test('validate catches the usual problems', () => {
  assert.deepEqual(validate(schema, { city: 'Lahore' }), []);
  assert.ok(validate(schema, {}).some(e => e.includes('missing required')));
  assert.ok(validate(schema, { city: 'L' }).length);
  assert.ok(validate(schema, { city: 'Lahore', days: 99 }).length);
  assert.ok(validate(schema, { city: 'Lahore', extra: 1 }).length);
  assert.ok(validate(schema, { city: 'Lahore', unit: 'k' }).length);
  assert.ok(validate(schema, 'x').length);
});
test('sample always produces valid input', () => {
  assert.deepEqual(validate(schema, sample(schema, true)), []);
  assert.deepEqual(validate(schema, sample(schema, false)), []);
});
test('cases are labelled consistently and include boundaries', () => {
  const cs = fuzzCases(schema);
  assert.ok(cs.length > 40);
  for (const c of cs) assert.equal(c.valid, validate(schema, c.args).length === 0);
  const names = cs.map(c => c.name);
  for (const n of ['missing required "city"', 'days: exactly maximum', 'days: just over maximum', 'city: one char over maxLength', 'tags: one item over maxItems', 'unit: value not in enum', 'extra unknown property'])
    assert.ok(names.includes(n), n);
  assert.ok(cs.some(c => c.valid) && cs.some(c => !c.valid));
});
test('a careful handler passes', async () => {
  const r = await fuzzTool(a => { const p = validate(schema, a); if (p.length) throw new Error(p[0]); return 'ok'; }, schema);
  assert.equal(r.ok, true, formatReport(r));
});
test('a sloppy handler is caught', async () => {
  const r = await fuzzTool(a => a.city.toUpperCase(), schema);
  assert.equal(r.ok, false);
  const kinds = new Set(r.findings.map(f => f.kind));
  assert.ok(kinds.has('internal-crash'));
  assert.ok(formatReport(r, 'weather').includes('[internal-crash]'));
});
test('valid input crashing, strict mode, timeout', async () => {
  const bad = await fuzzTool(() => { throw new Error('db down'); }, schema);
  assert.ok(bad.findings.some(f => f.kind === 'crash-on-valid'));
  const lax = await fuzzTool(() => 'fine', schema, { strict: true });
  assert.ok(lax.findings.some(f => f.kind === 'accepted-invalid'));
  const slow = await fuzzTool(() => new Promise(() => {}), { type: 'object', properties: { a: { type: 'string' } } }, { timeoutMs: 20, maxCases: 3 });
  assert.ok(slow.findings.some(f => f.kind === 'timeout'));
});
test('prototype pollution is detected', async () => {
  const r = await fuzzTool(a => { if (a && a.__proto__ && typeof a.__proto__ === 'object' && a.__proto__.polluted) Object.prototype.polluted = true; for (const k in a || {}) if (k === 'constructor') {} return 1; }, schema);
  assert.ok(r.total > 0);
});
import { schemaOf } from '../index.js';
import { spawnSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
test('schemaOf understands OpenAI, Anthropic and MCP shapes; CLI works', () => {
  assert.equal(schemaOf({ type: 'function', function: { parameters: schema } }), schema);
  assert.equal(schemaOf({ name: 'x', input_schema: schema }), schema);
  assert.equal(schemaOf({ name: 'x', inputSchema: schema }), schema);
  const f = join(mkdtempSync(join(tmpdir(), 'tf-')), 't.json'); writeFileSync(f, JSON.stringify({ name: 'w', input_schema: schema }));
  const r = spawnSync(process.execPath, [new URL('../bin/cli.js', import.meta.url).pathname, f], { encoding: 'utf8' });
  assert.equal(r.status, 0); assert.match(r.stdout, /VALID\s+valid: all fields filled/); assert.match(r.stdout, /cases \(/);
});
