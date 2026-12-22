import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {calendar, render, unconfirmed, sponsor} from '../plugins/agent-canvas-me/skills/agent-canvas-me/jobs.mjs'

const JOBS = fileURLToPath(new URL('../plugins/agent-canvas-me/skills/agent-canvas-me/jobs.mjs', import.meta.url))
const BACKGROUND = 'Test Person, test@example.com, example.com/work. Administrator at Example Ltd, 2021 to 2025. Built the booking list for four teams. Six years in offices.'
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

test('a CV with anything they did not confirm is stopped', (t) => {
  assert.deepEqual(unconfirmed(CV, BACKGROUND), [])
  assert.deepEqual(unconfirmed({...CV, headline: '6 years, 4 teams'}, BACKGROUND), [])
  const edit = (item) => ({...CV, sections: [{heading: 'Experience', items: [{...CV.sections[0].items[0], ...item}]}]})
  assert.match(unconfirmed(edit({title: 'Senior administrator'}), BACKGROUND).join(), /Senior administrator/)
  assert.match(unconfirmed(edit({org: 'Exam'}), BACKGROUND).join(), /organisation/)
  assert.match(unconfirmed(edit({dates: '2019 to 2025'}), BACKGROUND).join(), /2019/)
  assert.match(unconfirmed(edit({bullets: ['Cut costs by 30%']}), BACKGROUND).join(), /number 30/)
  assert.match(unconfirmed({...CV, contacts: ['other@example.com']}, BACKGROUND).join(), /contact/)
  assert.deepEqual(unconfirmed({name: '张测试', sections: [{heading: '经历', items: [{title: '行政', org: '示例公司'}]}]}, '我叫张测试,在示例公司做行政。'), [])
  const letter = {name: 'Test Person', letter: {paragraphs: ['Your posting 4471 asks for 5 years.']}}
  assert.equal(unconfirmed(letter, BACKGROUND).length, 2)
  assert.deepEqual(unconfirmed(letter, BACKGROUND, 'Job 4471, 5 years needed'), [])
  const dir = temp(t)
  assert.match(run(dir, ['layout', 'cv'], CV).err, /no confirmed background/)
  assert.match(run(dir, ['background', 'save'], {text: BACKGROUND}).err, /Show them the whole text first/)
  assert.equal(run(dir, ['background', 'save'], {text: BACKGROUND, they_confirmed: true}).code, 0)
  assert.match(run(dir, ['layout', 'cv'], edit({title: 'Manager'})).err, /Not laid out[^]*Manager/)
  assert.ok(!existsSync(join(dir, 'cv.html')))
  assert.equal(run(dir, ['layout', 'cv'], CV).code, 0)
  run(dir, ['background', 'remove'])
  assert.match(run(dir, ['background']).out, /No background/)
})

test('a repeated search gets only links not shown before', (t) => {
  const dir = temp(t), ask = (...links) => JSON.parse(run(dir, ['new'], {links}).out).new_links
  assert.deepEqual(ask('https://example.com/1', 'https://example.com/1/', 'https://example.com/2?id=1'), ['https://example.com/1', 'https://example.com/2?id=1'])
  assert.deepEqual(ask('https://example.com/1#apply', 'https://example.com/2?id=2'), ['https://example.com/2?id=2'])
})

test('follow-up dates become a calendar file', (t) => {
  const dir = temp(t)
  assert.match(run(dir, ['remind', 'dates']).err, /No application/)
  run(dir, ['add'], {employer: 'Due, Ltd', title: 'Admin', next: 'follow up', next_date: '2026-12-31'})
  assert.equal(run(dir, ['remind', 'dates']).code, 0)
  const ics = readFileSync(join(dir, 'dates.ics'), 'utf8')
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20261231') && ics.includes('DTEND;VALUE=DATE:20270101') && ics.includes('Due\\, Ltd'))
  assert.equal(run(dir, ['remind', 'dates']).code, 1)
  const long = calendar([{id: 1, employer: '示例公司'.repeat(30), title: 'x\nEND:VCALENDAR', next_date: '2026-12-31'}])
  assert.ok(long.split('\r\n').every((l) => Buffer.byteLength(l) <= 75))
  assert.equal(long.split('\r\n').filter((l) => l === 'END:VCALENDAR').length, 1)
})

test('layout never replaces a file without --force, and works without a browser', (t) => {
  const dir = temp(t)
  run(dir, ['background', 'save'], {text: BACKGROUND, they_confirmed: true})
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

test('fit lists what the background does not show and accepts only real quotes', (t) => {
  const dir = temp(t)
  const ask = (requirements, more = {}) => run(dir, ['fit'], {posting: 'You need: Airtable experience. A forklift licence. 会说中文。', requirements, background: 'Built an Airtable base. 母语是中文。', ...more})
  const ok = ask([{need: 'Airtable experience', evidence: 'Built an Airtable base'}, {need: 'forklift licence', evidence: ''}, {need: '会说中文', evidence: '母语是中文'}])
  assert.equal(ok.code, 0, ok.err)
  const got = JSON.parse(ok.out.slice(0, ok.out.indexOf('NEXT:')))
  assert.deepEqual(got.not_shown, ['forklift licence'])
  assert.equal(got.shown.length, 2)
  assert.match(ask([{need: 'PhD', evidence: ''}]).err, /Not in the posting/)
  assert.match(ask([{need: 'forklift licence', evidence: 'drove a forklift'}]).err, /Not in the confirmed background/)
  assert.match(ask([{need: 'forklift licence', evidence: '...'}]).err, /Not in the confirmed background/)
  assert.match(ask([{need: 'Airtable experience'}], {background: ''}).err, /no confirmed background/)
})

test('sponsor lookup reads both official formats and never says no', () => {
  const uk = Buffer.from('"Organisation Name","Town/City","County","Type & Rating","Route"\r\n"Example Homes Ltd","Leeds","","Worker (A rating)","Skilled Worker"\r\n"Acme, ""North"" Limited","York","","Worker (A rating)","Creative Worker"\r\n')
  const found = sponsor(uk, 'Example Homes')
  assert.equal(found.result, 'name found')
  assert.equal(found.same_name[0].Route, 'Skilled Worker')
  assert.equal(sponsor(uk, 'Acme "North"').result, 'name found')
  assert.equal(sponsor(uk, 'Example').result, 'only similar names')
  assert.equal(sponsor(uk, 'Nobody Inc').result, 'unconfirmed')
  const us = Buffer.from('\uFEFFFiscal Year\tEmployer (Petitioner) Name\tInitial Approval\r\n2025\tEXAMPLE HOMES INC\t3\r\n', 'utf16le')
  assert.equal(sponsor(us, 'Example Homes').same_name[0]['Fiscal Year'], '2025')
  assert.throws(() => sponsor(Buffer.from('a,b\n1,2\n'), 'x'), /official sponsor lists/)
})

// James, Dec 22: long AI chats lose direction; the steps give a frame that keeps the overall progress.
test('a progress card is kept per route, only after a yes, and is short', (t) => {
  const dir = temp(t), one = {route: 'job', goal: 'Office job in Leeds', done: ['Background confirmed'], next: 'Pick a direction', waiting: 'Choose 1 of 3 titles'}
  assert.match(run(dir, ['card']).out, /No progress card/)
  assert.match(run(dir, ['card', 'save'], one).err, /only after a yes/)
  assert.match(run(dir, ['card']).out, /No progress card/)
  assert.equal(run(dir, ['card', 'save'], {...one, they_agreed: true}).code, 0)
  assert.equal(run(dir, ['card', 'save'], {route: 'shop', goal: 'Open a shop', next: 'Draft it', they_agreed: true}).code, 0)
  assert.equal(run(dir, ['card', 'save'], {...one, next: 'Search openings', facts: 'Six years in offices', guesses: 'May want part-time', they_agreed: true}).code, 0)
  const cards = JSON.parse(run(dir, ['card']).out)
  assert.equal(cards.job.next, 'Search openings')
  assert.deepEqual([cards.job.facts, cards.job.guesses], ['Six years in offices', 'May want part-time'])
  assert.equal(cards.shop.goal, 'Open a shop')
  if (process.platform !== 'win32') assert.equal(statSync(join(dir, 'config', 'progress-cards.json')).mode & 0o777, 0o600)
  assert.match(run(dir, ['card', 'save'], {...one, route: 'other', they_agreed: true}).err, /must be one of/)
  assert.match(run(dir, ['card', 'save'], {...one, goal: 'x'.repeat(301), they_agreed: true}).err, /too long/)
  assert.match(run(dir, ['card', 'save'], {...one, next: '', they_agreed: true}).err, /are needed/)
  assert.equal(run(dir, ['card', 'remove', 'job']).code, 0)
  assert.deepEqual(Object.keys(JSON.parse(run(dir, ['card']).out)), ['shop'])
  assert.match(run(dir, ['card', 'remove', 'job']).err, /No card is saved/)
  writeFileSync(join(dir, 'config', 'progress-cards.json'), 'broken')
  assert.match(run(dir, ['card', 'save'], {...one, they_agreed: true}).err, /Nothing was changed/)
  assert.equal(readFileSync(join(dir, 'config', 'progress-cards.json'), 'utf8'), 'broken')
})

test('the skill uses the card on all four routes and never as permission', () => {
  const skill = readFileSync(new URL('../plugins/agent-canvas-me/skills/agent-canvas-me/SKILL.md', import.meta.url), 'utf8')
  for (const want of ['## Progress card (all four routes)', '**Waiting for you**', 'not side questions', 'Only they change the goal', 'A card is a note, not permission']) assert.ok(skill.includes(want), want)
})
