# apps/bot

Webhook server (Node's built-in `http`). Receives WhatsApp messages, runs `@wbs/core`, replies through `@wbs/channels`, stores everything with `@wbs/db` and `@wbs/cache`, and hands cases to the agent.

```bash
pnpm dev:bot
```

See [docs/lang/en/bot.md](../../docs/lang/en/bot.md).
