# GPT Connector

GPT Connector is a Phase 1 MVP npm CLI plus Claude Code skill for pulling ChatGPT conversations into Claude Code.

## Commands

```bash
gptconnect --help
gptconnect --version
gptconnect pull web <url> [--output <dir>] [--no-images] [--no-files] [--json]
gptconnect pull app <query> [--output <dir>] [--no-images] [--no-files] [--json]
gptconnect install --skills [--local] [--user]
```

The CLI writes successful pulls to:

```text
<outputDir>/
├── conversation.md
├── manifest.json
├── gptconnect.log
└── <attachments...>
```

## Phase 1 Scope

This MVP provides stable command parsing, output validation, manifest generation, skill installation, and mock-testable adapter boundaries. Real web and app pulling still depends on external ChatGPT state:

- web pull requires the underlying Playwright-based ChatGPT web workflow and a valid ChatGPT browser login
- app pull requires ChatGPT Windows App CDP on `http://127.0.0.1:9222/json`
- `--no-images` and `--no-files` are accepted and logged, but the underlying Phase 1 pull flow may still collect those resources

For web pulls, the normal skill flow checks whether the Playwright browser can see the target conversation. If not, the CLI returns `auth_required`; the `/gptc` skill asks the user to log in in the visible browser and reply `已登录`, then retries the same command.

For app pulls, the CLI checks `127.0.0.1:9222/json`. If ChatGPT App is running without CDP, it attempts to stop the current ChatGPT App process, restart it with `--remote-debugging-port=9222`, and wait for a page target. A cold restart can take 60-120 seconds.

Default `npm test` does not require ChatGPT login, network access, Playwright, or CDP.

To validate against your real ChatGPT web and Windows App conversations:

```powershell
$env:GPTCONNECTOR_REAL_WEB_URL = "https://chatgpt.com/c/<uuid>"
$env:GPTCONNECTOR_REAL_APP_QUERY = "<title keyword or uuid>"
npm run test:real
```

This real integration test is expected to fail if the browser is not logged in, Playwright cannot extract the web conversation, or ChatGPT App is not running with CDP on `127.0.0.1:9222`.

## Privacy

Pulled conversations and attachments may contain private data. They are written under `conversations/` by default, and that directory is ignored by git. Review `conversation.md`, attachments, `manifest.json`, and `gptconnect.log` before sharing or committing any generated output.

## Manual Acceptance

```bash
npm test
node bin/cli.js --help
node bin/cli.js --version
node bin/cli.js install --skills --local
node bin/cli.js pull web https://chatgpt.com/c/<uuid> --json
node bin/cli.js pull app <title-or-uuid> --json
```

For real web/app pulls, verify the relevant external environment first. If an external dependency is unavailable, the CLI should return a stable JSON status such as `playwright_missing`, `auth_required`, `cdp_unavailable`, or `extract_failed`.

## Implementation Notes

- Commands do not contain Playwright or CDP details.
- Adapters expose injectable process, CDP, and fixture hooks for offline tests.
- `manifest.json` is the stable contract consumed by `skills/gpt-connector/SKILL.md`.
