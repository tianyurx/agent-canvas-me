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

// James, Dec 22: the skill takes a seller through the whole flow, from what to sell to following up, drafts only.
const customers = readFileSync(new URL('../plugins/agent-canvas-me/skills/agent-canvas-me/references/customers.md', import.meta.url), 'utf8')
test('after publishing, the skill offers to find customers and never sends for the creator', () => {
  assert.ok(skill.includes('references/customers.md'))
  assert.ok(skill.indexOf('up to 5 people or companies') > skill.indexOf('Right after it is published'))
  for (const want of ['Only buyers are leads', '?ref=lead', 'send nothing', 'at most one follow-up', 'only after a clear yes', 'Leave Upwork out']) assert.ok(customers.includes(want), want)
})

test('publish prints how many people asked, then offers the customer search', async () => {
  const {createServer} = await import('node:http')
  const {spawn} = await import('node:child_process')
  const {mkdtempSync, rmSync, writeFileSync} = await import('node:fs')
  const {tmpdir} = await import('node:os')
  const {join} = await import('node:path')
  const links = {public: 'https://x.test/me/p/mia/', history: 'https://x.test/me/history/', preview: 'https://x.test/p'}
  const server = createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(req.url === '/me/api/publish/' ? {published: true, version: 2, links, customers: {on_me: [{title: 'Logo design', requests_30d: 7}]}} : {revision: 1, links}))
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const base = `http://127.0.0.1:${server.address().port}`
  const config = mkdtempSync(join(tmpdir(), 'me-'))
  writeFileSync(join(config, 'link-local.json'), JSON.stringify({token: 'test'}))
  try {
    const run = spawn(process.execPath, [new URL('../plugins/agent-canvas-me/skills/agent-canvas-me/me.mjs', import.meta.url).pathname, 'publish'],
      {env: {...process.env, ME_CONFIG_DIR: config, ME_SYNC_BASE: base, ME_NO_BROWSER: '1'}})
    let text = ''
    run.stdout.on('data', (d) => { text += d })
    run.stderr.on('data', (d) => { text += d })
    run.stdin.end('{"creator_said_yes":true}')
    await new Promise((r) => run.on('close', r))
    assert.match(text, /Logo design: 7/)
    assert.match(text, /search only after a yes, and send nothing/)
  } finally {
    server.close()
    rmSync(config, {recursive: true, force: true})
  }
})

// James, Dec 22: Me helps people find work they can do, whether someone already asked for it or not.
test('someone who asks what work they can do gets work first, then a page', () => {
  assert.ok(skill.includes('Exception: if they ask what work they could do'))
  for (const want of ['Already asked for', 'Not asked for yet', 'nobody has asked', 'never private individuals', 'Never promise work or income']) assert.ok(customers.includes(want), want)
})

// James, Dec 22: the easy parts of career advice (direction, practice interview, tracking) are in the job steps.
test('job help covers direction, openings, CV, practice interview and tracking, and stays honest', () => {
  const jobs = readFileSync(new URL('../plugins/agent-canvas-me/skills/agent-canvas-me/references/jobs.md', import.meta.url), 'utf8')
  assert.ok(skill.includes('references/jobs.md'))
  for (const want of ['**Direction.**', 'Open every posting', '**Practice interview.**', 'one at a time', '**Keep track.**', 'career centre', 'Never promise a job', 'Never invent or stretch experience', 'apply themselves', 'needs a page or an account', 'Or skip the questions', 'until they confirm it', 'Reactive Resume', 'Simplify Copilot', 'voice mode', 'Me earns nothing', 'forbids bots', 'after they say yes', 'jobs.mjs', '## 9i. Every week', 'only after a clear yes', 'Send and submit nothing']) assert.ok(jobs.includes(want), want)
})

// Fable's test, Dec 22: plain searches found only sellers' ads, and list dates were last replies.
test('leads come from boards where buyers post, each one checked, and closed-to-AI boards handed over', () => {
  for (const want of ['Go to the boards where buyers post', 'Check every post before you show it', "Hand over, don't open", "don't open it or its posts", 'original post date', 'limits paid work for them', 'older saved copy', 'say where you looked', 'never goes through Me is still a good result']) assert.ok(customers.includes(want), want)
})

// James, Dec 22: fill the gaps against other job and gig tools (voice, contracts, quiet customers, Upwork flow).
test('client steps draft only, give no legal verdict and do not sell to quiet customers first', () => {
  const read = f => readFileSync(new URL(`../plugins/agent-canvas-me/skills/agent-canvas-me/references/${f}`, import.meta.url), 'utf8')
  const clients = read('clients.md'), proposals = read('proposals.md'), sources = read('SOURCES.md')
  for (const want of ['never send it', "This isn't legal advice", 'Never say that it is safe to sign', 'Sell nothing and link nothing', 'At most one more message', 'Any reply ends the plan']) assert.ok(clients.includes(want), want)
  for (const want of ['Look for an invitation', 'answer each screening question separately', 'Connects this job needs and their balance', 'Never confirm or submit', "Don't score, rank"]) assert.ok(proposals.includes(want), want)
  for (const want of ['Apache License 2.0', 'MIT License', 'career-ops', 'upwork-agent-plugin']) assert.ok(sources.includes(want), want)
  assert.ok(customers.includes('post-check.mjs'))
})

// Fable's test, Dec 22 09:33Z: an expired post was shown first, and a full-time job was listed among gigs.
test('only posts that were read and are still open are shown, local first, gigs apart from jobs', () => {
  for (const want of ['A full-time job is not a gig', "Start every search with the person's city", 'a feed or a database entry is not a check', 'never show that post as open or recommend it']) assert.ok(customers.includes(want), want)
})

// User trial, Dec 22: ChatGPT listed postings it had not opened and answered with 8 sections at once.
test('job and gig steps go one at a time and show only postings that were read', () => {
  const jobs = readFileSync(new URL('../plugins/agent-canvas-me/skills/agent-canvas-me/references/jobs.md', import.meta.url), 'utf8')
  for (const text of [jobs, customers]) assert.ok(text.includes('**One step per message.**') && text.includes('Never estimate what they will earn') && text.includes('at most 3, a few lines each, and no drafts'))
  assert.ok(jobs.includes('3. **Openings.** Open every posting before you show it') && jobs.includes('is only a candidate'))
})
