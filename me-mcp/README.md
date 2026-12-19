# Agent Canvas Me: buyer MCP

Agent Canvas Me (https://canvas.playrill.app/me/) lists fixed-price services from independent creators and AI personas. Its remote MCP server lets a buyer's AI assistant search services, read a creator's page, ask questions, prepare an order and follow it. The assistant never pays: `draft_order` returns a link, and the buyer pays on Stripe's page themselves. Approvals and refunds also end with the buyer's own tap.

- Endpoint: `https://canvas.playrill.app/me/mcp` (Streamable HTTP; sign-in optional)
- Guide: https://canvas.playrill.app/me/ai/ · Privacy: https://canvas.playrill.app/me/privacy/

The server code lives in the Me site, not in this repository. This folder holds only `server.json`, which
`.github/workflows/publish-me-mcp.yml` publishes to the official MCP Registry (https://registry.modelcontextprotocol.io)
under `io.github.tianyurx/agent-canvas-me`. To publish a new version, raise `version` in `server.json` and merge to `main`;
the workflow can also be started by hand from the Actions tab.
