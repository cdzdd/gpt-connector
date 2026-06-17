---
name: gpt-connector
description: Pull a ChatGPT web or Windows App conversation into Claude Code with /gptc, summarize it, and continue from that context.
---

# GPT Connector

Use this skill when the user asks to import or continue a ChatGPT conversation with `/gptc`.

## Commands

Supported user requests:

```text
/gptc pull web <chatgpt conversation url>
/gptc pull app <title keyword or uuid>
```

Do not implement Playwright, CDP, browser automation, or attachment scraping inside this skill. The skill only calls `gptconnect`, reads the output contract, summarizes the pulled conversation, and continues the current Claude Code conversation.

## Web Flow

For `/gptc pull web <url>`:

1. Run `gptconnect pull web <url> --json`.
2. Parse stdout as JSON. Treat non-JSON stdout as a command failure and explain that the CLI contract was not met.
3. If `status` is `invalid_url`, ask the user for a URL like `https://chatgpt.com/c/<uuid>`.
4. If `status` is `playwright_missing`, tell the user the Playwright CLI dependency is missing and ask them to install or expose it before retrying.
5. If `status` is `auth_required`, tell the user that the Playwright browser is not logged in or the conversation is not visible. Ask the user to log in in the visible browser window, open the target conversation if needed, and reply exactly `已登录` when done. Wait for that reply, then rerun the same `gptconnect pull web <url> --json` command.
6. If `status` is `extract_failed` or `output_invalid`, summarize the failure and inspect `gptconnect.log` only for non-sensitive diagnostic hints.
7. If `ok` is true, read `manifest.json`, then read the `conversation.md` file named by the manifest.

## App Flow

For `/gptc pull app <query>`:

1. Run `gptconnect pull app <query> --json`.
2. Parse stdout as JSON.
3. If `status` is `cdp_unavailable`, explain that the CLI attempted to restart ChatGPT Windows App with `--remote-debugging-port=9222`. If it still failed, ask the user to start ChatGPT App and retry after the window is fully loaded.
4. If `status` is `no_match`, ask the user for a different title keyword or the conversation uuid.
5. If `status` is `multiple_matches`, show each candidate with index, title, and id. Ask the user which one to use. After the user chooses, run `gptconnect pull app <candidate id> --json`.
6. If `status` is `extract_failed` or `output_invalid`, summarize the failure and use `gptconnect.log` for a short diagnostic note.
7. If `ok` is true, read `manifest.json`, then read the `conversation.md` file named by the manifest.

## Success Handling

After a successful pull:

1. Read only the newly pulled ChatGPT conversation. Do not compact or rewrite the current Claude Code conversation history.
2. Summarize the pulled `conversation.md` into the structure below.
3. Keep the summary as active background for the rest of this Claude Code conversation.
4. Continue answering the user's next request using both the original Claude Code context and the pulled ChatGPT summary.
5. If `manifest.json` contains attachment warnings, briefly tell the user which referenced files were missing.

Use this summary structure:

```text
来源:
核心主题:
关键结论:
已有上下文:
未解决问题:
附件和文件:
继续对话时的注意事项:
```

## Guardrails

- Do not record cookies, tokens, full CDP WebSocket URLs, or private browser session details in the answer.
- Do not claim that images or files were fully downloaded if the manifest has missing attachment warnings.
- Do not treat `/compact` as an external file summarizer; read the pulled files and summarize them directly.
- Keep multi-match selection in the user-facing flow. The CLI is intentionally non-interactive.
