import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {render} from '../plugins/agent-canvas-me/skills/agent-canvas-me/jobs.mjs'

const JOBS = fileURLToPath(new URL('../plugins/agent-canvas-me/skills/agent-canvas-me/jobs.mjs', import.meta.url))
const CV = {name: 'Test Person', headline: 'Office administrator', contacts: ['test@example.com', 'https://example.com/work/'],
  sections: [{heading: 'Experience', items: [{title: 'Administrator', org: 'Example Ltd', dates: '2021 to 2025', bullets: ['Built the booking list']}]}]}

function run(dir, args, input) {
  const r = spawnSync(process.execPath, [JOBS, ...args], {cwd: dir, input: input === undefined ? '' : JSON.stringify(input), encoding: 'utf8',
    env: {...process.env, ME_CONFIG_DIR: join(dir, 'config'), ME_CHROME: ''}})
  return {code: r.status, out: r.stdout, err: r.stderr}
}
function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), 'me-jobs-'))
  t.after(() => rmSync(dir, {recursive: true, force: true}))
  return dir
}

test('a CV page shows the text as text, whatever it contains', () => {
  const page = render({...CV, lang: 'en"><script>', headline: '<img src=x onerror=alert(1)>', contacts: ['javascript:alert(1)', 'https://example.com/"x']})
  assert.ok(!page.includes('<script') && !page.includes('<img') && !page.includes('href="javascript'))
  assert.ok(page.includes('&lt;img src=x') && page.includes("default-src 'none'"))
  assert.throws(() => render({name: 'A'}), /sections/)
  assert.throws(() => render({sections: []}), /name/)
})

test('a letter keeps its paragraphs', () => {
  const page = render({name: 'Test Person', letter: {to: 'Example Ltd', paragraphs: ['One.', 'Two & three.']}})
  assert.ok(page.includes('<p>One.</p><p>Two &amp; three.</p>'))
})

test('layout never replaces a file without --force, and works without a browser', (t) => {
  const dir = temp(t)
  const first = run(dir, ['layout', 'cv'], CV)
  assert.equal(first.code, 0, first.err)
  assert.match(first.out, /Save as PDF/)
  assert.ok(existsSync(join(dir, 'cv.html')))
  writeFileSync(join(dir, 'mine.pdf'), 'their own file')
  assert.equal(run(dir, ['layout', 'mine.pdf'], CV).code, 1)
  assert.equal(readFileSync(join(dir, 'mine.pdf'), 'utf8'), 'their own file')
  assert.equal(run(dir, ['layout', 'cv'], CV).code, 1)
  assert.equal(run(dir, ['layout', 'cv', '--force'], CV).code, 0)
})

test('the application list adds, updates, sorts what is due first and removes', (t) => {
  const dir = temp(t)
  const add = (x) => run(dir, ['add'], x)
  assert.equal(add({employer: 'Later Ltd', title: 'Admin', applied: '2020-01-01', next_date: '2999-01-01'}).code, 0)
  assert.equal(add({employer: 'Due Ltd', title: 'Admin', link: 'https://example.com/1', next: 'follow up', next_date: '2020-01-10'}).code, 0)
  assert.match(add({employer: 'Due Ltd', title: 'Admin', link: 'https://example.com/1'}).err, /Already on the list as 2/)
  assert.match(add({employer: 'X', title: 'Y', next_date: '2026-02-31'}).err, /real date/)
  assert.match(add({employer: 'X', title: 'Y', next_date: '2026-13-01'}).err, /real date/)
  assert.match(add({employer: 'X', title: 'Y', password: 'z'}).err, /Unknown field/)
  let rows = JSON.parse(run(dir, ['list']).out).applications
  assert.deepEqual(rows.map((r) => [r.employer, r.due, r.status]), [['Due Ltd', true, 'to apply'], ['Later Ltd', false, 'applied']])
  assert.equal(run(dir, ['update', '2'], {status: 'interview', next_date: ''}).code, 0)
  assert.equal(run(dir, ['remove', '1']).code, 0)
  rows = JSON.parse(run(dir, ['list']).out).applications
  assert.deepEqual(rows.map((r) => [r.id, r.status]), [[2, 'interview']])
  assert.equal(run(dir, ['update', '9'], {status: 'x'}).code, 1)
  const file = join(dir, 'config', 'job-applications.json')
  if (process.platform !== 'win32') assert.equal(statSync(file).mode & 0o777, 0o600)
  writeFileSync(file, '{broken')
  assert.match(add({employer: 'X', title: 'Y'}).err, /Nothing was changed/)
  assert.equal(readFileSync(file, 'utf8'), '{broken')
})
