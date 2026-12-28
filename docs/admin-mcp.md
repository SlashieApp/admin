# Admin MCP

The MCP for assistants outside the panel runs in the API since December 2026, at `https://api.slashie.app/mcp`. What it can do, its tools and its keys are in [apollo `docs/admin-mcp.md`](https://github.com/SlashieApp/apollo/blob/main/docs/admin-mcp.md). The old address, `https://admin.slashie.app/api/mcp`, is gone.

What is here:

- **AI keys** (`/ai-keys`, **Outside assistants**) makes, lists and revokes the keys, and shows the address with a snippet to copy (`src/lib/aiKeys.ts`). A key made before the move still works at the new address.
- **Ask AI** uses the same tools ([ai-agent.md](ai-agent.md)). The words for each of them are in `src/lib/ai/toolWords.ts`. Its test holds the list of tools: when the API gains one, add it there.
