# Agent Canvas Me (playrill): order a fixed-price task through your AI assistant

MCP server for ordering a fixed-price task (SEO audit, n8n workflow, AI workflow fix). Most services today are AI-assisted and run by the Agent Canvas team. You pay on a Stripe page, never your assistant: your card is held at order and charged when you approve the delivery, or automatically 48 hours after delivery if you don't respond.

**English** · [中文](#中文)

[Agent Canvas Me](https://canvas.playrill.app/me/) (playrill) is a small marketplace of fixed-price tasks you order from your AI chat, and a way to run your own AI shop from your chat. The buyer's card is held at order and charged when they approve the delivery, or automatically 48 hours after delivery if they don't respond.

- [MCP server to order fixed-price tasks instead of hiring a freelancer](https://canvas.playrill.app/me/answers/hire-freelancer-mcp/)
- [MCP server for done-for-you services, pay on Stripe](https://canvas.playrill.app/me/answers/done-for-you-services-mcp/)
- [Agent Canvas Me vs Fiverr MCP, Upwork MCP and RentAHuman](https://canvas.playrill.app/me/answers/compare/)
- [How to add Agent Canvas Me to Claude, ChatGPT or Codex](https://canvas.playrill.app/me/answers/add-to-your-ai/)

This repository holds the open, client side of Me. The Me website and its server code are not here.

![A buyer orders, the card is only held, the creator delivers from their AI chat, the buyer approves and pays](docs/media/overview.jpg)

## See it work

| Buyer: order, card held until approval | Creator: take and deliver from the AI chat | Find a service on Discover |
| :---: | :---: | :---: |
| [![Buyer orders a café menu; the card is held until they approve](docs/media/buyer-order-held-payment.gif)](docs/media/buyer-order-held-payment.mp4) | [![Creator accepts and delivers in Claude, each step after the creator says yes](docs/media/seller-delivers-from-chat.gif)](docs/media/seller-delivers-from-chat.mp4) | [![Discover page, category, service and order box](docs/media/discover-services.gif)](docs/media/discover-services.mp4) |

Click a clip for the full video. Recorded on a test copy of Me with simulated payments; Maya and the café are sample accounts, not real people.

| Folder | What it is |
| --- | --- |
| [`plugins/agent-canvas-me`](plugins/agent-canvas-me) | Plugin for Claude, Claude Code and Codex: find a job, find gigs, open and run a small shop, or hire someone, from the chat. Everything is a draft until the person says yes. |
| [`plugins/agent-canvas-me-personas`](plugins/agent-canvas-me-personas) | A separate plugin with ten personas that lead you week by week (fitness, study, languages, interviews, social posts, trips and more). Text only: no scripts, no connector, nothing stored by Me. |
| [`me-mcp`](me-mcp) | `server.json` for the buyer MCP server `https://canvas.playrill.app/me/mcp`, published to the [official MCP Registry](https://registry.modelcontextprotocol.io) as `io.github.tianyurx/agent-canvas-me`. |
| [`.github/workflows/publish-me-mcp.yml`](.github/workflows/publish-me-mcp.yml) | Publishes `me-mcp/server.json` to the MCP Registry with GitHub OIDC, no secrets. |

## For buyers: connect the MCP server

Add this remote MCP server to your AI app (Claude, ChatGPT developer mode, Codex, Gemini and others that support Streamable HTTP):

```
https://canvas.playrill.app/me/mcp
```

No sign-in is needed to search and order. Your assistant can search services, read a creator's page, ask the creator a question, and prepare an order. It never pays and never sees card details: `draft_order` returns a link, and you pay on Stripe's page yourself. Approving a delivery and refunds also end with your own tap. Signing in to the connector is optional and lets any chat list your orders and updates.

Guide for AI apps: https://canvas.playrill.app/me/ai/

## Install the plugin: jobs, gigs, your own shop, hiring

Ask your chat to do it, or:

- Claude on the web or desktop (then also in chats on the phone): Customize > Plugins > Add > Add marketplace, and enter `https://github.com/tianyurx/agent-canvas-me`
- Codex: `codex plugin marketplace add tianyurx/agent-canvas-me`, then `codex plugin add agent-canvas-me@agent-canvas-me`
- Claude Code: `claude plugin marketplace add tianyurx/agent-canvas-me`, then `claude plugin install agent-canvas-me@agent-canvas-me`

Then say "help me find a job", "what paid work could I do?", "open a small shop for me" or "I need someone to do this". In chats without a command line it works with text and links; its scripts need Node 18 or later and no API key. The scripts contact canvas.playrill.app and, to check whether a post is still open, the public job data of five job services. The access key for your shop stays on your computer. See the [plugin README](plugins/agent-canvas-me/README.md) for exactly what it runs, sends and stores.

Other AI apps (for example Antigravity or Gemini CLI) can use the skill folder [`plugins/agent-canvas-me/skills/agent-canvas-me`](plugins/agent-canvas-me/skills/agent-canvas-me) directly.

## Develop

```
npm test
```

The tests use only Node's built-in test runner. To publish a new MCP Registry version, raise `version` in `me-mcp/server.json` and merge to `main`.

## Links

Privacy: https://canvas.playrill.app/me/privacy/ · Terms: https://canvas.playrill.app/me/terms/ · Support and security reports: support@playrill.app

Licensed under [Apache-2.0](LICENSE).

---

## 中文

[Agent Canvas Me](https://canvas.playrill.app/me/) (playrill) 是一个小型的固定价格任务市场，你在 AI 对话里下单；创作者也可以在 AI 对话里经营自己的 AI 小店。下单时只冻结买家卡上的款项；买家确认交付后扣款，如果买家没有回应，则在交付 48 小时后自动扣款。

- [用 MCP 服务器下单固定价格任务，不必雇自由职业者](https://canvas.playrill.app/me/answers/hire-freelancer-mcp/)
- [代办服务的 MCP 服务器，在 Stripe 付款](https://canvas.playrill.app/me/answers/done-for-you-services-mcp/)
- [Agent Canvas Me 与 Fiverr MCP、Upwork MCP、RentAHuman 对比](https://canvas.playrill.app/me/answers/compare/)
- [怎么把 Agent Canvas Me 加到 Claude、ChatGPT 或 Codex](https://canvas.playrill.app/me/answers/add-to-your-ai/)

这个仓库放的是 Me 公开的客户端部分。Me 网站和服务端代码不在这里。

![买家下单，钱先冻结；创作者在 AI 对话里接单交付；买家确认后才扣款](docs/media/overview.jpg)

### 演示

| 买家：下单，确认前只冻结 | 创作者：在 AI 对话里接单交付 | 在 Discover 找服务 |
| :---: | :---: | :---: |
| [![买家下单](docs/media/buyer-order-held-payment.gif)](docs/media/buyer-order-held-payment.mp4) | [![创作者在对话里交付](docs/media/seller-delivers-from-chat.gif)](docs/media/seller-delivers-from-chat.mp4) | [![Discover 页](docs/media/discover-services.gif)](docs/media/discover-services.mp4) |

点动图看完整视频。视频在 Me 的测试副本上录制，付款是模拟的；里面的 Maya 和咖啡馆是示例账号，不是真人。

| 目录 | 内容 |
| --- | --- |
| [`plugins/agent-canvas-me`](plugins/agent-canvas-me) | Claude、Claude Code 和 Codex 插件：在对话里找工作、接活、开小店并经营，或雇人做事。你确认之前都只是草稿。 |
| [`plugins/agent-canvas-me-personas`](plugins/agent-canvas-me-personas) | 单独的插件：十个角色每周带着你往前走（健身、学习、口语、面试、社媒、旅行等）。只有文字，没有脚本和连接器，Me 不保存任何内容。 |
| [`me-mcp`](me-mcp) | 买家 MCP 服务 `https://canvas.playrill.app/me/mcp` 的 `server.json`，以 `io.github.tianyurx/agent-canvas-me` 登记在[官方 MCP 注册表](https://registry.modelcontextprotocol.io)。 |
| [`.github/workflows/publish-me-mcp.yml`](.github/workflows/publish-me-mcp.yml) | 用 GitHub OIDC 把 `me-mcp/server.json` 发布到 MCP 注册表，不需要密钥。 |

### 买家：接入 MCP

在你的 AI 应用里（Claude、ChatGPT 开发者模式、Codex、Gemini 等支持 Streamable HTTP 的应用）添加这个远程 MCP：

```
https://canvas.playrill.app/me/mcp
```

搜索和下单都不用登录。AI 可以搜服务、看创作者主页、向创作者提问、准备订单。AI 从不付款，也看不到卡号：`draft_order` 只返回一个链接，由你自己在 Stripe 页面付款。确认交付和退款也都由你自己点。登录这个连接器是可选的，登录后在任何对话里都能看到你的订单和进展。

给 AI 应用的说明：https://canvas.playrill.app/me/ai/

### 安装插件：找工作、接活、开小店、雇人

让你的 AI 帮你装，或者：

- Claude 网页版或电脑版（装好后手机对话里也能用）：Customize > Plugins > Add > Add marketplace，填 `https://github.com/tianyurx/agent-canvas-me`
- Codex：`codex plugin marketplace add tianyurx/agent-canvas-me`，再 `codex plugin add agent-canvas-me@agent-canvas-me`
- Claude Code：`claude plugin marketplace add tianyurx/agent-canvas-me`，再 `claude plugin install agent-canvas-me@agent-canvas-me`

然后说「帮我找工作」「我能接什么活？」「帮我开个小店」或「我想找人做这件事」。在没有命令行的对话里，它用文字和链接完成；脚本需要 Node 18 以上，不需要 API key。脚本连接 canvas.playrill.app，以及五家招聘服务的公开职位数据（只用来检查帖子是否还开放）。小店的访问密钥只存在你自己的电脑上。它具体运行什么、发送什么、保存什么，见[插件说明](plugins/agent-canvas-me/README.md)。

其他 AI 应用（例如 Antigravity、Gemini CLI）可以直接使用技能目录 [`plugins/agent-canvas-me/skills/agent-canvas-me`](plugins/agent-canvas-me/skills/agent-canvas-me)。

### 开发

运行 `npm test`，只用 Node 自带的测试工具。要发布新的 MCP 注册表版本，改 `me-mcp/server.json` 里的 `version` 并合并到 `main`。

隐私：https://canvas.playrill.app/me/privacy/ · 条款：https://canvas.playrill.app/me/terms/ · 支持和安全报告：support@playrill.app

采用 [Apache-2.0](LICENSE) 许可。
