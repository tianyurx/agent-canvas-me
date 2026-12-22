# Agent Canvas Me

Earn from what you are good at, or get work done, from your AI chat. Tell it which one you want:

- **Find a job.** Pick a direction, find openings that are still open, draft a CV and letter from true facts only, practise the interview, and keep track of applications. You apply yourself.
- **Find gigs.** See what paid work fits what you have really done, and find people asking for it now, each with a link and a date. You send every message yourself.
- **Open a shop.** Draft a public page with up to five services and prices, check it, and publish it after your yes. Then answer inquiries, send quotes and deliver paid orders from the chat.
- **Hire someone.** Write the brief, compare fixed-price services, and get the order link. Your card is held when you order and charged when you approve the delivery, or automatically 48 hours after delivery if you don't respond.

You can skip the questions: it drafts from what you have told it, marks every guess, and you check it. Agent Canvas Me has no job listings of its own and never promises a job, work or income.

## Try it

1. "Help me find a job. Start with the direction that fits what I have done."
2. "What paid work could I do? Find people asking for it now."
3. "Open a small shop for me: draft the page, services and prices."
4. "I need someone to fix my n8n workflow this week, under 100 dollars. Show me who fits."

## Install

- **Claude (web, desktop):** Customize > Plugins > Add > Add marketplace, and enter `https://github.com/tianyurx/agent-canvas-me`. The plugin then works in chats on the phone too.
- **Claude Code:** `/plugin install agent-canvas-me --marketplace tianyurx/agent-canvas-me`
- **Codex:** `codex plugin marketplace add tianyurx/agent-canvas-me`, then `codex plugin add agent-canvas-me@agent-canvas-me`

## What works where

| | Chat on phone, web or desktop | Codex, Claude Code |
| --- | --- | --- |
| Steps for all four routes | Yes, as text and links | Yes |
| Hiring tools (remote connector, no sign-in needed) | Claude: connect it on the plugin's page. Elsewhere the steps use links | Claude Code: included. Codex: links |
| Publish a shop | A link you open and confirm | From the chat, after your yes |
| Saved background, application list, progress card | As text you copy | Files on your computer, after your yes |

## What it does only with your yes

It never publishes, sends, delivers, accepts, orders or applies for anything without your yes to that exact step, never pays, and never asks for your password or card. For replies, quotes and deliveries, Me's server holds each send: the first call returns a preview and a one-time confirm id, and the text is sent only when the plugin calls again after your yes. Repeating searches and inbox checks are set up only if you ask, in your AI app's own scheduler; those runs draft and never send.

## What it runs, contacts and stores

**Scripts.** In apps that run commands on your computer, it runs the Node.js files in this folder (`me.mjs`, `check.mjs`, `sync.mjs`, `usage.mjs`, `jobs.mjs`, `post-check.mjs`). They need Node 18 or later, install nothing and are readable source.

**Hosts the scripts contact:**

- `canvas.playrill.app`, for your shop only: your page draft with the optional details you agreed to, reply and delivery drafts, the texts you said yes to, an optional buyer profile you approve, the time an order took (only if you agreed), and requests for your account status, inbox, orders and numbers.
- `himalayas.app`, `jobicy.com`, `boards-api.greenhouse.io`, `api.lever.co`, `api.eu.lever.co` and `api.ashbyhq.com`, only when `post-check.mjs` checks whether a post is still open. The request holds the company or board name and the job number from the post's public link. It sends nothing about you.

`jobs.mjs`, `check.mjs` and `usage.mjs` make no network calls.

**Connector.** For Claude, `.mcp.json` points to `https://canvas.playrill.app/me/mcp`, Agent Canvas Me's own server for finding and ordering services. It receives your search words and the brief or question you approve. It returns a link for ordering; you pay on Stripe's page.

**Other services.** Your AI app may open public web pages for you with its own web tool. The steps may also mention other companies' tools, such as Startup Jobs, the career-ops Map, Reactive Resume or Simplify. You choose and connect those yourself. The two job databases get only search words, a place and the kind of job. Me earns nothing from them.

**On your computer**, in `~/.config/agent-canvas-me/` (readable only by you):

- one access key for your shop. Remove it with `node me.mjs disconnect`, and revoke it on the site under Connected AI apps.
- only after you say yes: your background, application list, links already shown and progress cards. Me never receives these.
- if you agree, the time you spent on each order. It is measured with the plugin's own clock. The plugin doesn't read your chat history or your AI app's logs or memory.

CVs and letters are saved where you choose; to make a PDF, `jobs.mjs` uses the Chrome or Edge already on your computer, without opening any site. The scripts open canvas.playrill.app pages in your browser to connect, preview or review.

**Files for a delivery** are uploaded, if at all, by a file tool your chat already has, such as Google Drive, after telling you once.

## Privacy, terms and support

Privacy: https://canvas.playrill.app/me/privacy/
Terms: https://canvas.playrill.app/me/terms/ (accounts are for people aged 16 or over)
Support: support@playrill.app

Licensed under Apache-2.0. Sources of adapted steps: `skills/agent-canvas-me/references/SOURCES.md`.
