#!/usr/bin/env node
// Is this post still open, and when was it posted? Node 18+, no dependencies, no account.
//   node post-check.mjs <link> [<link> ...]   check up to 10 posts
//   node post-check.mjs read <link> < page.txt   the same, plus the page's own text: "expired or filled" means closed
//   node post-check.mjs where [group or kind]  places where buyers and employers post (places.json)
//
// It asks only public job APIs, at fixed addresses built from the link, and follows no redirects. Sites whose
// terms bar automated access are never contacted: the answer is hand_over, and the person opens the link.
// "closed" needs a definite sign from the source; anything unclear is unconfirmed, because calling a live
// post closed costs the person a real chance. That rule follows career-ops (MIT, github.com/santifer/career-ops).
import {readFileSync, realpathSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const PLACES = JSON.parse(readFileSync(new URL('./places.json', import.meta.url), 'utf8'))
const TIMEOUT = 8000
const SEG = /^[A-Za-z0-9._~-]+$/

// Terms read Dec 22, 2026 (see places.json), plus sites this project never automates.
const HAND_OVER = ['community.make.com', 'community.n8n.io', 'community.airtable.com', 'forum.bubble.io', 'news.ycombinator.com',
  'idealist.org', 'remotive.com', 'upwork.com', 'fiverr.com', 'freelancer.com', 'linkedin.com', 'reddit.com', 'craigslist.org', 'indeed.com']

const day = v => {
  if (v === null || v === undefined || v === '') return null
  const d = new Date(typeof v === 'number' && v < 1e11 ? v * 1000 : v)
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10)
}
const under = (host, name) => host === name || host.endsWith('.' + name)
const safe = (...parts) => parts.every(p => p && SEG.test(p) && !p.includes('..'))

async function get(url) {
  const res = await fetch(url, {redirect: 'manual', headers: {accept: 'application/json', 'user-agent': 'agent-canvas-me-post-check'}, signal: AbortSignal.timeout(TIMEOUT)})
  let body = null
  try { body = await res.json() } catch {}
  return {status: res.status, body}
}

const unsure = note => ({status: 'unconfirmed', note})
const other = status => unsure(`The source answered ${status}. Open the page to make sure.`)

const SOURCES = [
  {name: 'Himalayas', match(u) {
    const m = under(u.hostname, 'himalayas.app') && u.pathname.match(/^\/companies\/([^/]+)\/jobs\/([^/]+)\/?$/)
    return m && safe(m[1], m[2]) && [m[1], m[2]]
  }, async run([company, slug]) {
    const {status, body} = await get(`https://himalayas.app/jobs/api/companies/${company}/jobs/${slug}`)
    if (status === 410) return {status: 'closed', closes: day(body?.expiryDate)}
    const j = body?.job
    if (status !== 200 || !j) return other(status)
    return {status: 'open', title: j.title, by: j.companyName, updated: day(j.pubDate), closes: day(j.expiryDate), places: j.locationRestrictions || [],
      note: 'The date is the last update, not always the first post. Name Himalayas as the source and link to its page.'}
  }},
  {name: 'Jobicy', match(u) {
    const m = under(u.hostname, 'jobicy.com') && u.pathname.match(/^\/jobs\/(\d+)(?:-[^/]*)?\/?$/)
    return m && [m[1]]
  }, async run([id]) {
    const {status, body} = await get(`https://jobicy.com/api/jobs/status?ids=${id}`)
    const now = status === 200 && body?.jobs?.find(j => String(j.id) === id)?.status
    if (now === 'closed') return {status: 'closed'}
    if (now !== 'active') return other(now || status)
    const j = (await get(`https://jobicy.com/api/jobs?jobId=${id}`).catch(() => null))?.body?.jobs?.[0]
    return {status: 'open', title: j?.jobTitle, by: j?.companyName, posted: day(j?.pubDate), closes: day(j?.expiryDate), note: 'Name Jobicy as the source and link to its page.'}
  }},
  {name: 'Greenhouse', match(u) {
    const m = /^(job-)?boards(\.eu)?\.greenhouse\.io$/.test(u.hostname) && u.pathname.match(/^\/([^/]+)\/jobs\/(\d+)\/?$/)
    return m && safe(m[1]) && [m[1], m[2]]
  }, async run([board, id]) {
    const {status, body} = await get(`https://boards-api.greenhouse.io/v1/boards/${board}/jobs/${id}`)
    if (status === 404 || status === 410) return {status: 'closed'}
    if (status !== 200 || !body?.title) return other(status)
    return {status: 'open', title: body.title, by: body.company_name, posted: day(body.first_published), updated: day(body.updated_at), closes: day(body.application_deadline)}
  }},
  {name: 'Lever', match(u) {
    const h = u.hostname.match(/^jobs\.((?:eu\.)?lever\.co)$/), m = h && u.pathname.match(/^\/([^/]+)\/([^/]+)(?:\/apply)?\/?$/)
    return m && safe(m[1], m[2]) && [h[1], m[1], m[2]]
  }, async run([host, site, id]) {
    const {status, body} = await get(`https://api.${host}/v0/postings/${site}/${id}`)
    // Lever leaves some live postings out of this feed, so a 404 is not proof.
    if (status !== 200 || !body?.text) return other(status)
    return {status: 'open', title: body.text, posted: day(body.createdAt)}
  }},
  {name: 'Ashby', match(u) {
    const m = u.hostname === 'jobs.ashbyhq.com' && u.pathname.match(/^\/([^/]+)\/([0-9a-f-]{36})(?:\/application)?\/?$/i)
    return m && safe(m[1]) && [m[1], m[2].toLowerCase()]
  }, async run([org, id]) {
    const {status, body} = await get(`https://api.ashbyhq.com/posting-api/job-board/${org}`)
    if (status !== 200 || !Array.isArray(body?.jobs)) return other(status)
    const j = body.jobs.find(x => String(x.id || '').toLowerCase() === id || String(x.jobUrl || '').toLowerCase().includes(id))
    if (!j) return unsure("It is no longer on the employer's public list, so it is probably closed. Open the page to make sure.")
    return {status: 'open', title: j.title, posted: day(j.publishedAt)}
  }},
]

// A page can still show its apply button, or a feed still list it, after the post is over: the notice on the page wins.
const THING = '(?:job|position|posting|post|listing|role|opening|vacancy|project|internship|advert(?:isement)?|request|ad)'
const OVER = '(?:expired|filled|closed|unavailable|no longer (?:available|active|open|accepting)|not accepting)'
const NOTICE = new RegExp(`\\b${THING}s?\\b[^.!?\\n]{0,40}?\\b(?:has|have|is|are|was|may)\\b[^.!?\\n]{0,20}?\\b${OVER}\\b` +
  `|\\b(?:expired or filled|filled or expired|no longer accepting (?:applications|applicants|proposals|bids)` +
  `|applications? (?:are|is|have|has)(?: now| been)* closed|${THING} (?:expired|filled|closed))\\b` +
  '|(?:职位|岗位|招聘|项目|申请)(?:已经?)(?:关闭|过期|招满|结束|截止|下线)|停止招聘', 'i')
const NOT_YET = /\b(?:if|until|till|when|once|before|unless|not (?:yet )?(?:expired|filled|closed))\b/i

/** The sentence on a page that says the post is over, or null. */
export function notice(text) {
  for (const part of String(text || '').slice(0, 200000).split(/(?<=[.!?。！？])\s*|\n+/)) {
    const m = NOTICE.exec(part)
    if (m && !NOT_YET.test(part)) return part.slice(Math.max(0, m.index - 60), m.index + m[0].length + 60).trim()
  }
  return null
}

/** pageText: what the page itself says, when you opened it or the person pasted it. */
export async function checkPost(link, pageText = '') {
  const out = await check(link), said = notice(pageText)
  return said ? {...out, status: 'closed', said, note: "The page itself says the post is over. Don't show it as open."} : out
}

async function check(link) {
  let u
  try { u = new URL(link) } catch { return {link, ...unsure('This is not a full link.')} }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return {link, ...unsure('This is not a web link.')}
  if (HAND_OVER.some(h => under(u.hostname, h)))
    return {link, status: 'hand_over', note: "Automated access isn't allowed here, so nothing was opened. Give the person this link and ask them to paste the post, its date and the number of replies."}
  for (const s of SOURCES) {
    const found = s.match(u)
    if (!found) continue
    try { return {link, source: s.name, ...await s.run(found)} } catch { return {link, source: s.name, ...unsure('The source could not be reached. Open the page to make sure.')} }
  }
  return {link, ...unsure("There is no public feed for this site, so nothing was opened. If its terms don't forbid automated access, open this one page and read the date, the deadline and whether it is closed. Otherwise give the person the link.")}
}

export function where(word = '') {
  const w = word.toLowerCase()
  return PLACES.kinds.filter(k => !w || [k.group, k.id, k.name].some(x => x.toLowerCase().includes(w)))
}

async function main([first, ...rest]) {
  if (!first) { console.error('Usage: node post-check.mjs <link> [...] | read <link> < page.txt | where [group or kind]'); process.exit(2) }
  if (first === 'where') {
    const kinds = where(rest.join(' '))
    if (!kinds.length) console.log('No match. Kinds: ' + PLACES.kinds.map(k => k.id).join(', '))
    else console.log(JSON.stringify({checked: PLACES.checked, access: PLACES.access, kinds}, null, 1))
    return
  }
  if (first === 'read') {
    console.log(JSON.stringify(await checkPost(rest[0] || '', readFileSync(0, 'utf8'))))
    return
  }
  const links = [first, ...rest].slice(0, 10)
  for (const l of links) console.log(JSON.stringify(await checkPost(l)))
  if (rest.length > 9) console.log('Only the first 10 links were checked.')
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2))
