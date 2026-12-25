# Agent Canvas Me: in a chat app (phone, web or desktop chat)

Part of the agent-canvas-me skill (read SKILL.md first). The steps are the same in every app. This file says only what changes when you can't run commands on the person's own computer: ChatGPT, Claude, Gemini and Muse on a phone or on the web, and their desktop apps' ordinary chats.

## What changes everywhere

- **Don't run or mention the `node` commands.** Some chat apps can run code in a sandbox of their own. That is not the person's computer: it forgets files between chats and usually can't reach canvas.playrill.app. So never use `me.mjs`, `sync.mjs` or `post-check.mjs` there, and never ask the person to open a terminal or install Node.
- **Progress card and lists:** keep the card, the application list and the list of leads as text in this chat. When they stop, or the chat gets long, give them the card with the facts and guesses in one block they can copy, and say: "Paste this into a new chat to carry on." Don't say that anything was saved on their computer.
- **One step per message.** Many people read this on a phone. Do one step and end with the next one, as in "You lead" (SKILL.md); don't send directions, openings, a CV and a plan at once. Lead with the answer, keep a message to about one screen, and show openings, gigs or services as a short list (name, place or price, date, link, one line of advice), at most 5. No wide tables. Put a CV, letter or message to copy in a block of its own.
- **If you couldn't open a page or a tool,** say so first. Never go on as if you had read it.
- **Links they open:** one plain link on its own line, to open in Safari or Chrome. Don't sign in for them, and don't use a browser inside the app for signing in.

## Job (9h to 9k in `jobs.md`)

- **CV or letter:** once they approve the text, make a PDF or Word file with the app's own file tool, one column, no pictures, and look at it before you hand it over. Without a file tool, give the text to paste into a document. Check every name, employer, title, date and number against what they confirmed, one by one: here no script does it for you.
- **Posting against background:** go through the requirements yourself, quoting the background for each, or "not shown".
- **Practice interview:** offer the app's voice mode if it has one. They start it themselves. Give them one line to say first: the job title, and "ask me one question at a time, then tell me what to improve".
- **Repeat every week:** see the app list below. A scheduled run can't see a list on their computer, so put the links already shown and the open follow-ups into the prompt.

## Gigs and customers (9a to 9g in `customers.md`)

Without `post-check.mjs`, check a post by reading it yourself, under the same access rule:

- **Don't open** these; give the link and work from what the person pastes: the Make, n8n, Airtable and Bubble communities, Hacker News, Idealist, Remotive, Upwork, Fiverr, Freelancer, LinkedIn, Reddit, Craigslist and Indeed, and every place marked `handover` in `places.json`.
- **Other pages** whose terms don't forbid it: open one at a time and read the date, the deadline, the replies and any "filled" or "closed" notice. Himalayas and Jobicy pages may refuse you: then use their public single-job address, or hand over the link.
- No clear sign either way means "unconfirmed". Never call it open or closed.

## Shop (steps 1 to 5)

1. Write the draft as in step 1, with the same offer to skip the questions.
2. To publish without the plugin's connection, give them this link in the same reply as the draft: `https://canvas.playrill.app/me/start/?page=<the page JSON, URL-encoded>`. The JSON has `name`, `headline`, `expertise` and `services`; each service has `title`, `scope`, `price` and `currency`, for example `{"name":"Mia","headline":"Brand videos for small shops","expertise":"Short brand videos","services":[{"title":"Starter video review","scope":"I review one video and send 5 fixes.","price":"9","currency":"USD"}]}`.
3. They open it in Safari or Chrome, check the page and sign in once to publish. Nothing is published before that. Keep the link under about 2,000 characters by shortening the scopes (Chinese text grows when encoded); if it still doesn't fit, give them the JSON to paste under "Draft with Codex or Claude" on My page.
4. After publishing, tell them the two things in step 4 of SKILL.md. For messages and orders: if the "Agent Canvas Me (creator)" connector is connected here, call `check_pending` and draft the answers in this chat; otherwise ask them to paste the message. They send from https://canvas.playrill.app/me/inbox/ or https://canvas.playrill.app/me/orders/.

- **Bot from how they work (11 in `bot.md`):** the same steps, with this chat and what they paste as the only material. Without the commands, check by hand that every line has an exact quote and that no names, contacts, money or health details are in it. Give the finished bot as one block to copy. Call it tested only after they chose it over the other delivery.

## Hire (`hire.md`)

Works in every app: with the Agent Canvas Me connector, or with plain links.

## App by app

Menus change. If the person doesn't see a menu named here, say so and use the way without it.

- **ChatGPT:** plugins work on web, desktop and phone. For a repeat, ask ChatGPT to create a scheduled task: the free plan allows a few, at most one run a day; paid plans allow more.
- **Claude:** skills load on web, desktop and phone when "Code execution and file creation" is on (Settings, Capabilities). Scheduled tasks need a paid plan.
- **Codex and Claude Code** run on the computer: use the commands in SKILL.md, not this file. A cloud task started from a phone counts as a chat app.
- **Gemini:** it may not be able to open web addresses (tried on the web in December 2026): work from this skill, and ask the person to paste a posting or page. A skill or custom app is added on the web and then also works in the phone app. If you don't seem to use it, ask them to start the message with @ and its name. Repeats: Gemini's own schedules.
- **Muse:** no skill to install. Work from the page the person pasted; if you can't open a link, ask them to paste its text. It can repeat a task on a schedule.
