# GPT Connector Manual Acceptance Checklist

Run these after `npm test` passes:

- `npm link`
- `gptconnect --version`
- `gptconnect install --skills`
- Confirm `.claude/skills/gpt-connector/SKILL.md` exists.
- If `CODEX_HOME` is set, confirm `$CODEX_HOME/skills/gpt-connector/SKILL.md` exists.
- Run `gptconnect pull web <chatgpt-url> --json` with a logged-in browser environment.
- Run `gptconnect pull app <query> --json` with ChatGPT Windows App CDP available on `127.0.0.1:9222`.
- Confirm `multiple_matches` output is shown by the skill and that the user is asked to choose a candidate.
- Confirm successful output includes `conversation.md`, `manifest.json`, and `gptconnect.log`.
- Confirm the skill reads the manifest, reads `conversation.md`, summarizes the pulled ChatGPT conversation only, and continues the current Claude Code conversation with that summary as background.

Default automated tests intentionally do not require real ChatGPT login, real network extraction, Playwright browser state, or live CDP state.

For web validation, if the CLI returns `auth_required`, log in inside the browser opened by Playwright and rerun the same command after the page can show the target conversation. In the `/gptc` skill flow, the assistant waits for the user to reply `已登录` before retrying.

For app validation, if CDP is not available, the CLI attempts to restart ChatGPT App with `--remote-debugging-port=9222` and waits for the CDP page target. This can take 60-120 seconds on a cold start.

## Real Integration Test

Use this when you want to validate the product against real ChatGPT data:

```powershell
$env:GPTCONNECTOR_REAL_WEB_URL = "https://chatgpt.com/c/<uuid>"
$env:GPTCONNECTOR_REAL_APP_QUERY = "<title keyword or uuid>"
npm run test:real
```

The real test requires both pulls to succeed and produce non-empty `conversation.md` plus `manifest.json`. It is intentionally not part of `npm test`, because it depends on your login state, Playwright session, ChatGPT App, CDP port, and live ChatGPT UI.

If the App test returns `cdp_unavailable`, restart ChatGPT App with:

```powershell
Get-Process -Name ChatGPT -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Process "C:\Program Files\WindowsApps\OpenAI.ChatGPT-Desktop_1.2026.133.0_x64__2p2nqsd0c76g0\app\ChatGPT.exe" -ArgumentList "--remote-debugging-port=9222"
```
