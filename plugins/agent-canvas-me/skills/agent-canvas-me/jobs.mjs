#!/usr/bin/env node
// Job search helpers that run only on this computer: lay out a CV or letter, and keep a list of applications.
// No network, no account, no dependencies. Our own code; the layout lessons (one column, plain system fonts, no
// ligatures, so that application systems read the PDF's text correctly) come from career-ops (MIT).
import {chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {homedir, tmpdir} from 'node:os'
import {dirname, join, resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const HELP = `node jobs.mjs layout OUT [--force]   CV or letter as JSON on stdin; writes OUT.html, and OUT.pdf if Chrome, Edge or Chromium is installed
node jobs.mjs fit                    {"posting":"full text","requirements":[{"need":"exact words from the posting","evidence":"exact words from the background, or empty"}]} on stdin
node jobs.mjs sponsor FILE EMPLOYER  look an employer up in an official sponsor list you downloaded (UK register or US H-1B data, .csv)
node jobs.mjs add                    {"employer","title","link","applied":"YYYY-MM-DD","status","next","next_date":"YYYY-MM-DD","note"} on stdin
node jobs.mjs update ID              the fields to change, on stdin
node jobs.mjs remove ID
node jobs.mjs list                   every application, what is due first
node jobs.mjs background             show the saved background; "background save" with {"text":"...","they_confirmed":true} on stdin; "background remove"
node jobs.mjs card                   every saved progress card; "card save" with {"route":"job|gigs|shop|hire","goal","done":[],"next","waiting","facts","guesses","they_agreed":true} on stdin; "card remove ROUTE"
node jobs.mjs new                    {"links":["https://..."]} on stdin: prints only the links not shown before, and remembers them
node jobs.mjs remind OUT [--force]   a calendar file (OUT.ics) with every dated next step`

const fail = (text) => { throw new Error(text) }
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]))
const list = (v, name) => v == null ? [] : Array.isArray(v) ? v : fail(`"${name}" must be a list.`)

function contact(v) {
  const text = String(v).trim()
  if (/^https?:\/\/\S+$/i.test(text)) return `<a href="${esc(text)}">${esc(text.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''))}</a>`
  if (/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(text)) return `<a href="mailto:${esc(text)}">${esc(text)}</a>`
  return esc(text)
}

const CSS = `@page{size:var(--paper);margin:16mm}*{box-sizing:border-box;font-variant-ligatures:none}
body{margin:0 auto;max-width:178mm;font:10.5pt/1.45 Arial,"Helvetica Neue","Liberation Sans","Arial Unicode MS","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif;color:#111;background:#fff}
@media screen{body{padding:12mm 16px}}h1{font-size:19pt;line-height:1.2;margin:0}h2{font-size:11.5pt;margin:15pt 0 5pt;padding-bottom:2pt;border-bottom:.75pt solid #777;break-after:avoid}
h3{font-size:10.5pt;margin:8pt 0 0;break-after:avoid}p{margin:3pt 0}ul{margin:3pt 0;padding-left:14pt}li{margin:1.5pt 0;break-inside:avoid}a{color:inherit;text-decoration:none}
.head{font-size:11.5pt}.meta{color:#444}.letter p{margin:0 0 9pt;white-space:pre-line}`

// The confirmed background is the only source of facts. Before a CV or letter is laid out, its numbers, names, employers,
// titles and contacts must all be in that text (or, for a letter, in the posting). Wording still needs a person's eye.
const WORDS = {one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12}
const plain = (v) => String(v ?? '').normalize('NFKC').toLowerCase()
export const squash = (v) => plain(v).replace(/https?:\/\/(www\.)?/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
const tight = (v) => squash(v).replace(/ /g, '')
export const numbers = (v) => (plain(v).match(/\d+(?:[.,]\d+)*/g) || []).map((n) => n.replace(/,(?=\d{3}(?!\d))/g, ''))
export const has = (text, part) => /[^\x00-\x7f]/.test(part) ? tight(text).includes(tight(part)) : ` ${squash(text)} `.includes(` ${squash(part)} `)

export function unconfirmed(d, background, posting = '') {
  const missing = []
  const known = new Set(numbers(background))
  for (const w of squash(background).split(' ')) if (WORDS[w]) known.add(String(WORDS[w]))
  if (d.letter) for (const n of numbers(posting)) known.add(n)
  const number = (v) => { for (const n of numbers(v)) if (!known.has(n)) missing.push(`the number ${n} in "${String(v).slice(0, 80)}"`) }
  const name = (v, what) => { if (v && !has(background, v)) missing.push(`${what} "${v}"`) }
  name(d.name, 'the name')
  for (const c of list(d.contacts, 'contacts')) if (!tight(background).includes(tight(c))) missing.push(`the contact "${c}"`)
  number(d.headline); number(d.summary)
  if (d.letter) list(d.letter.paragraphs, 'letter.paragraphs').forEach(number)
  for (const s of list(d.sections, 'sections')) {
    number(s.text); list(s.bullets, 'bullets').forEach(number)
    for (const i of list(s.items, 'items')) {
      name(i.title, 'the title'); name(i.org, 'the organisation'); name(i.place, 'the place')
      number(i.dates); number(i.text); list(i.bullets, 'bullets').forEach(number)
    }
  }
  return [...new Set(missing)]
}

// Which of a posting's requirements does the confirmed background show? The AI pairs them up; this checks that both quotes
// are real, so a requirement can't be made up and a match can't rest on something the person never said.
export function fit(posting, requirements, facts) {
  const rows = list(requirements, 'requirements')
  if (!squash(posting)) fail('"posting" is empty. Paste the full text of the posting.')
  if (!rows.length) fail('"requirements" is empty.')
  const out = {shown: [], not_shown: []}
  for (const row of rows) {
    const need = String(row?.need ?? '').trim(), evidence = String(row?.evidence ?? '').trim()
    if (!squash(need) || !has(posting, need)) fail(`Not in the posting: "${need}". Copy each requirement word for word.`)
    if (!evidence) out.not_shown.push(need)
    else if (!squash(evidence) || !has(facts, evidence)) fail(`Not in the confirmed background: "${evidence}". Copy the words that show it, or leave "evidence" empty.`)
    else out.shown.push({need, evidence})
  }
  return out
}

// Official sponsor lists. A miss is never a "no": lists hold legal names, not brands, and lag behind. (That rule, and the UK
// register's column names, come from career-ops' sponsor-check, MIT.) The file is downloaded separately; nothing here goes online.
function csv(text) {
  const mark = (text.split(/\r?\n/, 1)[0].match(/\t/g) || []).length ? '\t' : ','
  const rows = []; let row = [], cell = '', quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++ } else quoted = false }
    else if (c === '"' && !cell) quoted = true
    else if (c === mark) { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = '' }
    else cell += c
  }
  if (cell || row.length) rows.push([...row, cell.replace(/\r$/, '')])
  return rows
}
const FORMS = /\b(ltd|limited|plc|llp|llc|inc|incorporated|corp|corporation|co|company)\b/g
const legal = (v) => squash(v).replace(FORMS, ' ').replace(/ +/g, ' ').trim() || squash(v)

export function sponsor(bytes, employer) {
  const text = (bytes[0] === 0xff && bytes[1] === 0xfe ? bytes.toString('utf16le') : bytes.toString('utf8')).replace(/^\uFEFF/, '')
  const [head = [], ...rows] = csv(text)
  const at = head.findIndex((h) => /^(organi[sz]ation name|employer\b.*)$/i.test(h.trim()))
  if (at < 0) fail('No "Organisation Name" or "Employer" column: this is not one of the official sponsor lists.')
  const want = legal(employer)
  if (!want) fail('Give the employer\'s name.')
  const show = (row) => Object.fromEntries(head.map((h, i) => [h.trim(), String(row[i] ?? '').trim()]).filter(([h, v]) => h && v))
  const same = [], similar = []
  for (const row of rows) {
    const name = legal(row[at])
    if (name && name === want) same.push(row)
    else if (name && want.length > 2 && (` ${name} `.includes(` ${want} `) || (name.length > 3 && ` ${want} `.includes(` ${name} `)))) similar.push(row)
  }
  return {result: same.length ? 'name found' : similar.length ? 'only similar names' : 'unconfirmed', same_name: same.slice(0, 10).map(show), similar_names: similar.slice(0, 10).map(show),
    more: Math.max(0, same.length - 10) + Math.max(0, similar.length - 10)}
}

// CV: {lang, paper, name, headline, contacts[], summary, sections:[{heading, text, items:[{title, org, place, dates, text, bullets[]}], bullets[]}]}
// Letter: {lang, paper, name, contacts[], letter:{date, to, paragraphs[]}}
export function render(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) fail('Send one JSON object.')
  if (!String(d.name ?? '').trim()) fail('"name" is missing.')
  const bullets = (v, n) => { const b = list(v, n); return b.length ? `<ul>${b.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '' }
  const para = (v) => v ? `<p>${esc(v)}</p>` : ''
  let body
  if (d.letter) {
    const paragraphs = list(d.letter.paragraphs, 'letter.paragraphs')
    if (!paragraphs.length) fail('"letter.paragraphs" is empty.')
    body = `<div class="letter">${para(d.letter.date)}${para(d.letter.to)}${paragraphs.map(para).join('')}</div>`
  } else {
    const sections = list(d.sections, 'sections')
    if (!sections.length) fail('"sections" is empty.')
    body = para(d.summary) + sections.map((s) => `<section><h2>${esc(s.heading || fail('A section has no "heading".'))}</h2>${para(s.text)}${list(s.items, 'items').map((i) =>
      `<h3>${[i.title, i.org].filter(Boolean).map(esc).join(', ')}</h3>${[i.dates, i.place].some(Boolean) ? `<p class="meta">${[i.dates, i.place].filter(Boolean).map(esc).join(' · ')}</p>` : ''}${para(i.text)}${bullets(i.bullets, 'bullets')}`).join('')}${bullets(s.bullets, 'bullets')}</section>`).join('')
  }
  const paper = d.paper === 'letter' ? 'letter' : 'A4'
  const lang = /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(d.lang || '') ? d.lang : 'en'
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${esc(d.name)}</title><style>:root{--paper:${paper}}${CSS}</style></head><body><header><h1>${esc(d.name)}</h1>${d.headline ? `<p class="head">${esc(d.headline)}</p>` : ''}<p class="meta">${list(d.contacts, 'contacts').map(contact).join(' · ')}</p></header>${body}</body></html>\n`
}

function browser() {
  if (process.env.ME_CHROME !== undefined) return process.env.ME_CHROME || null // "" means: don't look for one
  const win = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean)
  const known = ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Chromium.app/Contents/MacOS/Chromium', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge',
    ...win.flatMap((p) => [join(p, 'Google/Chrome/Application/chrome.exe'), join(p, 'Microsoft/Edge/Application/msedge.exe')])]
  return known.find((p) => existsSync(p)) || null
}

export function layout(d, out, force = false) {
  const base = resolve(out.replace(/\.(html|pdf)$/i, ''))
  const html = `${base}.html`, pdf = `${base}.pdf`
  const page = render(d)
  const taken = [html, pdf].filter((p) => existsSync(p))
  if (taken.length && !force) fail(`${taken.join(' and ')} already exists. Use another name, or --force after they agree to replace it.`)
  mkdirSync(dirname(base), {recursive: true})
  writeFileSync(html, page, {mode: 0o600})
  rmSync(pdf, {force: true})
  const app = browser()
  if (app) {
    const profile = mkdtempSync(join(tmpdir(), 'me-cv-')) // a separate, empty profile: never the person's own browser data
    try {
      spawnSync(app, ['--headless', '--disable-gpu', '--no-first-run', '--no-pdf-header-footer', `--user-data-dir=${profile}`, `--print-to-pdf=${pdf}`, pathToFileURL(html).href], {timeout: 45000, stdio: 'ignore'})
    } finally { try { rmSync(profile, {recursive: true, force: true, maxRetries: 3}) } catch {} }
  }
  if (existsSync(pdf) && statSync(pdf).size) { chmodSync(pdf, 0o600); return {html, pdf} }
  return {html, pdf: null}
}

const FIELDS = ['employer', 'title', 'link', 'applied', 'status', 'next', 'next_date', 'note']
const file = (name) => join(process.env.ME_CONFIG_DIR || join(homedir(), '.config', 'agent-canvas-me'), name)
const store = () => file('job-applications.json')
function load(path = store()) {
  if (!existsSync(path)) return []
  let rows
  try { rows = JSON.parse(readFileSync(path, 'utf8')) } catch { fail(`${path} can't be read. Nothing was changed.`) }
  return Array.isArray(rows) ? rows : fail(`${path} is not a list. Nothing was changed.`)
}
function write(path, text) {
  mkdirSync(dirname(path), {recursive: true, mode: 0o700})
  const temp = `${path}.${process.pid}.tmp`
  writeFileSync(temp, text, {mode: 0o600})
  renameSync(temp, path)
}
const save = (rows, path = store()) => write(path, JSON.stringify(rows, null, 1) + '\n')

export const background = {
  path: () => file('background.txt'),
  read: () => existsSync(file('background.txt')) ? readFileSync(file('background.txt'), 'utf8') : '',
  save(input) {
    const text = String(input?.text ?? '').trim()
    if (!text) fail('"text" is empty.')
    if (input.they_confirmed !== true) fail('Show them the whole text first. Save it with "they_confirmed":true only after they say it is right.')
    write(file('background.txt'), text + '\n')
  },
  remove: () => rmSync(file('background.txt'), {force: true}),
}

// One short progress card per route, so a long or new chat finds its way back to the goal. It records no permission.
const ROUTES = ['job', 'gigs', 'shop', 'hire']
export const card = {
  read() {
    const path = file('progress-cards.json')
    if (!existsSync(path)) return {}
    let cards
    try { cards = JSON.parse(readFileSync(path, 'utf8')) } catch { fail(`${path} can't be read. Nothing was changed.`) }
    return cards && typeof cards === 'object' && !Array.isArray(cards) ? cards : fail(`${path} is not a set of cards. Nothing was changed.`)
  },
  save(input, today = new Date().toLocaleDateString('sv')) {
    if (!ROUTES.includes(input?.route)) fail(`"route" must be one of: ${ROUTES.join(', ')}.`)
    if (input.they_agreed !== true) fail('Ask once whether they want the card kept on this computer. Save it with "they_agreed":true only after a yes.')
    const line = (v, name) => {
      const text = String(v ?? '').replace(/\s+/g, ' ').trim()
      return text.length > 300 ? fail(`"${name}" is too long. Keep each line under 300 characters.`) : text
    }
    const done = list(input.done, 'done').map((v) => line(v, 'done')).filter(Boolean)
    if (done.length > 10) fail('"done" has more than 10 lines. Merge the older ones.')
    const made = {goal: line(input.goal, 'goal'), done, next: line(input.next, 'next'), waiting: line(input.waiting, 'waiting'), facts: line(input.facts, 'facts'), guesses: line(input.guesses, 'guesses'), updated: today}
    if (!made.goal || !made.next) fail('"goal" and "next" are needed.')
    write(file('progress-cards.json'), JSON.stringify({...card.read(), [input.route]: made}, null, 1) + '\n')
    return made
  },
  remove(route) {
    const cards = card.read()
    if (!ROUTES.includes(route) || !cards[route]) fail(`No card is saved for "${route}".`)
    delete cards[route]
    write(file('progress-cards.json'), JSON.stringify(cards, null, 1) + '\n')
  },
}

// For a repeated search: which links has this person not been shown yet?
export function onlyNew(links) {
  const path = file('job-links-shown.json')
  const shown = load(path), key = (l) => String(l).trim().replace(/#.*$/, '').replace(/\/$/, '')
  const seen = new Set(shown), fresh = []
  for (const l of list(links, 'links')) {
    if (!/^https?:\/\//i.test(String(l))) fail('Each link must start with http:// or https://.')
    if (!seen.has(key(l))) { seen.add(key(l)); fresh.push(String(l).trim()) }
  }
  if (fresh.length) save([...seen].slice(-5000), path)
  return fresh
}

// Follow-up dates as all-day events, so reminders work without any account or server.
export function calendar(rows) {
  const text = (v) => String(v ?? '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&')
  const day = (d, add = 0) => new Date(Date.parse(`${d}T00:00:00Z`) + add * 864e5).toISOString().slice(0, 10).replace(/-/g, '')
  const fold = (line) => { // lines of at most 75 bytes, never splitting a character
    const out = []; let cur = '', size = 0
    for (const ch of line) { const n = Buffer.byteLength(ch); if (size + n > 74) { out.push(cur); cur = ' '; size = 1 } cur += ch; size += n }
    return [...out, cur].join('\r\n')
  }
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, '')
  const events = rows.filter((r) => r.next_date).flatMap((r) => ['BEGIN:VEVENT', `UID:job-${r.id}@agent-canvas-me.local`, `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${day(r.next_date)}`, `DTEND;VALUE=DATE:${day(r.next_date, 1)}`, `SUMMARY:${text(`${r.next || 'Follow up'}: ${r.employer}, ${r.title}`)}`,
    ...(r.link ? [`DESCRIPTION:${text(r.link)}`] : []), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Job search', 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT'])
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Agent Canvas Me//Job search//EN', ...events, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n'
}
function realDate(v) {
  const t = /^\d{4}-\d\d-\d\d$/.test(v) ? new Date(`${v}T00:00:00Z`) : null
  return Boolean(t && !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === v)
}
function clean(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) fail('Send one JSON object.')
  const row = {}
  for (const [k, v] of Object.entries(input)) {
    if (!FIELDS.includes(k)) fail(`Unknown field "${k}". Use: ${FIELDS.join(', ')}.`)
    row[k] = String(v ?? '').trim().slice(0, 1000)
    if ((k === 'applied' || k === 'next_date') && row[k] && !realDate(row[k])) fail(`"${k}" must be a real date, YYYY-MM-DD.`)
    if (k === 'link' && row[k] && !/^https?:\/\//i.test(row[k])) fail('"link" must start with http:// or https://.')
  }
  return row
}
const find = (rows, id) => rows.find((r) => String(r.id) === String(id)) || fail(`No application ${id ?? ''}. Run: list`)

export const track = {
  add(input) {
    const row = clean(input)
    if (!row.employer || !row.title) fail('"employer" and "title" are needed.')
    const rows = load()
    const same = rows.find((r) => row.link && r.link === row.link)
    if (same) fail(`Already on the list as ${same.id}. Use: update ${same.id}`)
    const entry = {id: rows.reduce((m, r) => Math.max(m, r.id), 0) + 1, status: row.applied ? 'applied' : 'to apply', ...row}
    save([...rows, entry])
    return entry
  },
  update(id, input) {
    const rows = load(), row = find(rows, id)
    Object.assign(row, clean(input))
    save(rows)
    return row
  },
  remove(id) {
    const rows = load(), row = find(rows, id)
    save(rows.filter((r) => r !== row))
    return row
  },
  list(today = new Date().toLocaleDateString('sv')) {
    const rows = load().map((r) => ({...r, due: Boolean(r.next_date && r.next_date <= today)}))
    return rows.sort((a, b) => (a.next_date || '9999').localeCompare(b.next_date || '9999') || a.id - b.id)
  },
}

function stdin() {
  try { return JSON.parse(readFileSync(0, 'utf8')) } catch { fail('Send valid JSON on stdin.') }
}

function main([cmd, arg, ...rest]) {
  if (cmd === 'layout' && arg && !arg.startsWith('--')) {
    const d = stdin()
    render(d) // shape errors first
    const facts = background.read() || String(d.background ?? '')
    if (!facts.trim()) fail('There is no confirmed background to check this against. Show them their background, and once they say it is right either save it ("background save", if they agree to keep it on this computer) or pass it as "background" in this JSON.')
    const missing = unconfirmed(d, facts, String(d.posting ?? ''))
    if (missing.length) fail(`Not laid out. These are not in the background they confirmed:\n- ${missing.join('\n- ')}\nTake them out, or ask whether they are true. If yes, add them to the background and have it confirmed again. Never add them on your own.`)
    const made = layout(d, arg, rest.includes('--force'))
    console.log(made.pdf ? `PDF: ${made.pdf}\nWeb page: ${made.html}\nNEXT: names, numbers and contacts match the confirmed background. Wording can't be checked by a script: read each sentence against it yourself, look at the PDF, then ask them to check it before they send it.`
      : `Web page: ${made.html}\nNEXT: no PDF was made. They open the page in a browser and choose Print, then Save as PDF. Names, numbers and contacts match the confirmed background; read each sentence against it yourself.`)
  } else if (cmd === 'fit') {
    const d = stdin(), facts = background.read() || String(d?.background ?? '')
    if (!facts.trim()) fail('There is no confirmed background to compare with. Show them their background first, then save it or pass it as "background" in this JSON.')
    console.log(JSON.stringify(fit(d.posting, d.requirements, facts), null, 1))
    console.log('NEXT: "not_shown" means the background does not say it, not that they lack it. Ask about the must-haves. Judge yourself whether each piece of evidence really meets its requirement.')
  } else if (cmd === 'sponsor' && arg && rest.length) {
    if (!existsSync(arg)) fail(`${arg} does not exist. Download the official list first.`)
    console.log(JSON.stringify(sponsor(readFileSync(arg), rest.join(' ')), null, 1))
    console.log('NEXT: a found name means this name is on the list, not that they will sponsor this job: check that it is the same company, and the route or year. "unconfirmed" never means they won\'t sponsor. Either way the person asks the employer.')
  } else if (cmd === 'add') console.log(JSON.stringify(track.add(stdin())))
  else if (cmd === 'update') console.log(JSON.stringify(track.update(arg, stdin())))
  else if (cmd === 'remove') console.log(JSON.stringify(track.remove(arg)))
  else if (cmd === 'list') console.log(JSON.stringify({saved_in: store(), applications: track.list()}, null, 1))
  else if (cmd === 'background' && !arg) console.log(background.read() || 'No background is saved on this computer.')
  else if (cmd === 'background' && arg === 'save') { background.save(stdin()); console.log(`Saved on this computer: ${background.path()}`) }
  else if (cmd === 'background' && arg === 'remove') { background.remove(); console.log('Removed.') }
  else if (cmd === 'card' && !arg) {
    const cards = card.read()
    console.log(Object.keys(cards).length ? JSON.stringify(cards, null, 1) : 'No progress card is saved on this computer.')
  } else if (cmd === 'card' && arg === 'save') { console.log(JSON.stringify(card.save(stdin()), null, 1)); console.log('NEXT: go on with "next". A card is a note, not permission to send, publish, order or pay.') }
  else if (cmd === 'card' && arg === 'remove') { card.remove(rest[0]); console.log('Removed.') }
  else if (cmd === 'new') console.log(JSON.stringify({new_links: onlyNew(stdin().links)}))
  else if (cmd === 'remind' && arg && !arg.startsWith('--')) {
    const rows = track.list().filter((r) => r.next_date), out = resolve(arg.replace(/\.ics$/i, '') + '.ics')
    if (!rows.length) fail('No application has a "next_date" yet.')
    if (existsSync(out) && !rest.includes('--force')) fail(`${out} already exists. Use another name, or --force after they agree to replace it.`)
    write(out, calendar(rows))
    console.log(`Calendar file: ${out} (${rows.length} reminders)\nNEXT: they open it to add the dates to their own calendar.`)
  } else { console.log(HELP); if (cmd && cmd !== 'help') process.exitCode = 1 }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { main(process.argv.slice(2)) } catch (e) { console.error(e.message); process.exitCode = 1 }
}
