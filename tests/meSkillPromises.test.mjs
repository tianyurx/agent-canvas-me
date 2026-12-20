import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const skill = readFileSync(new URL('../plugins/agent-canvas-me/skills/agent-canvas-me/SKILL.md', import.meta.url), 'utf8')

// James, Dec 20: after publishing, sellers hear that chat does everything and they only tap to confirm,
// plus the one-time payout setup. These lines got lost once on the site; keep them here too.
test('after publishing, the skill tells the creator chat runs the shop and to connect payouts', () => {
  assert.ok(skill.includes('run your shop just by chatting with me'))
  assert.ok(skill.includes('You only tap to confirm each step'))
  assert.ok(skill.includes('/me/orders/#setup'))
})
