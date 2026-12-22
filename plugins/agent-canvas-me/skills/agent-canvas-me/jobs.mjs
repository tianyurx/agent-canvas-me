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
node jobs.mjs add                    {"employer","title","link","applied":"YYYY-MM-DD","status","next","next_date":"YYYY-MM-DD","note"} on stdin
node jobs.mjs update ID              the fields to change, on stdin
node jobs.mjs remove ID
node jobs.mjs list                   every application, what is due first`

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
const store = () => join(process.env.ME_CONFIG_DIR || join(homedir(), '.config', 'agent-canvas-me'), 'job-applications.json')
function load() {
  if (!existsSync(store())) return []
  let rows
  try { rows = JSON.parse(readFileSync(store(), 'utf8')) } catch { fail(`${store()} can't be read. Nothing was changed.`) }
  return Array.isArray(rows) ? rows : fail(`${store()} is not a list. Nothing was changed.`)
}
function save(rows) {
  mkdirSync(dirname(store()), {recursive: true, mode: 0o700})
  const temp = `${store()}.${process.pid}.tmp`
  writeFileSync(temp, JSON.stringify(rows, null, 1) + '\n', {mode: 0o600})
  renameSync(temp, store())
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
    const made = layout(stdin(), arg, rest.includes('--force'))
    console.log(made.pdf ? `PDF: ${made.pdf}\nWeb page: ${made.html}\nNEXT: look at the PDF yourself, then ask them to check it before they send it.`
      : `Web page: ${made.html}\nNEXT: no PDF was made. They open the page in a browser and choose Print, then Save as PDF.`)
  } else if (cmd === 'add') console.log(JSON.stringify(track.add(stdin())))
  else if (cmd === 'update') console.log(JSON.stringify(track.update(arg, stdin())))
  else if (cmd === 'remove') console.log(JSON.stringify(track.remove(arg)))
  else if (cmd === 'list') console.log(JSON.stringify({saved_in: store(), applications: track.list()}, null, 1))
  else { console.log(HELP); if (cmd && cmd !== 'help') process.exitCode = 1 }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { main(process.argv.slice(2)) } catch (e) { console.error(e.message); process.exitCode = 1 }
}
