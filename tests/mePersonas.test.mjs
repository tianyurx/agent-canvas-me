import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const root = new URL('../plugins/agent-canvas-me-personas/', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const keys = readdirSync(new URL('skills/', root));

test('every persona skill names itself and says when to use it', () => {
  assert.equal(keys.length, 18);
  for (const k of keys) {
    const [, name, description] = read(`skills/${k}/SKILL.md`).match(/^---\nname: (.+)\ndescription: (".+")\n---\n/) ?? [];
    assert.equal(name, k);
    assert.ok(JSON.parse(description).length < 1024);
    assert.match(description, /by name/);
  }
});

test('every persona says it is an AI, asks before scheduling and has a crisis rule', () => {
  for (const k of keys) {
    const text = read(`skills/${k}/SKILL.md`);
    assert.match(text, /You are an AI/);
    assert.match(text, /only after a yes/);
    assert.match(text, /emergency number/);
  }
});

test('the listening companion stays out of the plugin, and the plugin has no connector or scripts', () => {
  for (const k of ['ori', 'note']) assert.ok(!keys.includes(k));
  for (const f of ['.mcp.json', '.codex-mcp.json', 'hooks']) assert.ok(!existsSync(new URL(f, root)));
  for (const k of keys) assert.deepEqual(readdirSync(new URL(`skills/${k}/`, root)), ['SKILL.md']);
});
