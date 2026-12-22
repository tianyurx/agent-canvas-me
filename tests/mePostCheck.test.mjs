import test from 'node:test'
import assert from 'node:assert/strict'
import {checkPost, notice, where} from '../plugins/agent-canvas-me/skills/agent-canvas-me/post-check.mjs'

const real = globalThis.fetch
let asked = []
const answer = map => {
  asked = []
  globalThis.fetch = async url => {
    asked.push(String(url))
    const [status, body] = map[String(url)] || [500, null]
    return {status, json: async () => { if (body === null) throw new Error('no body'); return body }}
  }
}
test.after(() => { globalThis.fetch = real })

test('sites that bar automated access are handed over and never contacted', async () => {
  answer({})
  for (const l of ['https://community.make.com/t/need-help/1', 'https://community.n8n.io/t/x/2', 'https://community.airtable.com/jobs-board-16/a-3',
    'https://forum.bubble.io/t/x/4', 'https://www.linkedin.com/jobs/view/5', 'https://old.reddit.com/r/forhire', 'https://www.idealist.org/en/nonprofit-job/x'])
    assert.equal((await checkPost(l)).status, 'hand_over', l)
  assert.deepEqual(asked, [])
})

test('unknown sites and look-alike hosts are not contacted', async () => {
  answer({})
  for (const l of ['https://example.com/jobs/1', 'http://127.0.0.1/companies/a/jobs/b', 'https://himalayas.app.evil.example/companies/a/jobs/b',
    'file:///etc/passwd', 'not a link', 'https://himalayas.app/companies/a/jobs/..%2f..%2fx']) assert.equal((await checkPost(l)).status, 'unconfirmed', l)
  assert.deepEqual(asked, [])
})

test('Himalayas: open, closed, unknown', async () => {
  const api = 'https://himalayas.app/jobs/api/companies/acme/jobs/'
  answer({[api + 'a']: [200, {job: {title: 'Intern', companyName: 'Acme', pubDate: 1797789483, expiryDate: 1802973482}}], [api + 'b']: [410, {expiryDate: 1797789483}], [api + 'c']: [404, null]})
  const open = await checkPost('https://himalayas.app/companies/acme/jobs/a?utm_source=api')
  assert.equal(open.status, 'open'); assert.equal(open.updated, '2026-12-20'); assert.equal(open.posted, undefined)
  assert.equal((await checkPost('https://himalayas.app/companies/acme/jobs/b')).status, 'closed')
  assert.equal((await checkPost('https://himalayas.app/companies/acme/jobs/c')).status, 'unconfirmed')
})

test('Jobicy: status first, then the date', async () => {
  const s = 'https://jobicy.com/api/jobs/status?ids='
  answer({[s + 1]: [200, {jobs: [{id: 1, status: 'active'}]}], 'https://jobicy.com/api/jobs?jobId=1': [200, {jobs: [{id: 1, jobTitle: 'Writer', pubDate: '2026-12-21T01:07:16+00:00'}]}],
    [s + 2]: [200, {jobs: [{id: 2, status: 'closed'}]}], [s + 3]: [200, {jobs: [{id: 3, status: 'unknown'}]}]})
  const open = await checkPost('https://jobicy.com/jobs/1-writer')
  assert.equal(open.status, 'open'); assert.equal(open.posted, '2026-12-21')
  assert.equal((await checkPost('https://jobicy.com/jobs/2-x')).status, 'closed')
  assert.equal((await checkPost('https://jobicy.com/jobs/3-x')).status, 'unconfirmed')
})

test('employer job pages: closed only on a definite sign', async () => {
  const id = 'c7b83875-430c-4e82-a773-de1368460baa'
  answer({'https://boards-api.greenhouse.io/v1/boards/acme/jobs/7': [200, {title: 'Analyst', first_published: '2026-12-01T00:00:00Z'}], 'https://boards-api.greenhouse.io/v1/boards/acme/jobs/8': [404, {}],
    'https://api.lever.co/v0/postings/acme/9': [404, {}], 'https://api.lever.co/v0/postings/acme/10': [200, {text: 'Designer', createdAt: 1797789483000}],
    'https://api.ashbyhq.com/posting-api/job-board/acme': [200, {jobs: [{id, title: 'Editor', publishedAt: '2026-12-02T00:00:00Z'}]}]})
  assert.equal((await checkPost('https://job-boards.greenhouse.io/acme/jobs/7')).posted, '2026-12-01')
  assert.equal((await checkPost('https://boards.greenhouse.io/acme/jobs/8')).status, 'closed')
  assert.equal((await checkPost('https://jobs.lever.co/acme/9')).status, 'unconfirmed')
  assert.equal((await checkPost('https://jobs.lever.co/acme/10/apply')).posted, '2026-12-20')
  assert.equal((await checkPost('https://jobs.ashbyhq.com/acme/' + id)).status, 'open')
  assert.equal((await checkPost('https://jobs.ashbyhq.com/acme/' + id.replace('c7', 'd8'))).status, 'unconfirmed')
  assert.equal((await checkPost('https://jobs.lever.co/other/1')).status, 'unconfirmed')  // server error
})

test('the list has 5 kinds of work for each group, and every place names its terms and access', () => {
  for (const g of ['freelancer', 'early-career', 'student']) assert.equal(where().filter(k => k.group === g).length, 5, g)
  for (const p of where().flatMap(k => k.places)) {
    assert.ok(['api', 'page', 'handover'].includes(p.access) && p.terms.startsWith('https://') && p.newest && p.reply, p.name)
    if (p.access === 'api') assert.ok(p.query.startsWith('https://'), p.name)
  }
  assert.equal(where('translation')[0].id, 'translation')
})

test('a notice on the page means closed, even when the feed still lists it', async () => {
  for (const t of ['This job is expired or filled.', 'The position has been filled', 'Sorry, this listing is no longer available.', 'We are no longer accepting applications for this role.',
    'Applications are now closed', 'Job expired', '该职位已关闭', 'This posting may have expired or been filled']) assert.ok(notice('Apply now\n' + t + '\nDeadline Dec 23'), t)
  for (const t of ['Open until filled.', 'We will close this post when the position is filled.', 'Forms must be filled out in full.', 'If the position has been filled we will tell you.',
    'You will work closely with a closed group of clients.', 'This position is not yet filled.', '']) assert.equal(notice(t), null, t)
  answer({'https://himalayas.app/jobs/api/companies/acme/jobs/a': [200, {job: {title: 'Intern'}}]})
  const link = 'https://himalayas.app/companies/acme/jobs/a'
  assert.equal((await checkPost(link, 'A great role.')).status, 'open')
  assert.equal((await checkPost(link, 'This job is expired or filled.')).status, 'closed')
})
