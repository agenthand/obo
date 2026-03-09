---
name: obo
description: Control the user's real Chrome browser with their logged-in sessions, cookies, and extensions. Triggers include "open a website", "click a button", "fill a form", "take a screenshot", "check my email", "browse as me", or any task requiring the user's authenticated browser.
allowed-tools: Bash(obo:*), Bash(npx @agenthand/obo:*)
---

# obo — Open Browser Operator

Control the user's real Chrome browser via CLI. The browser keeps all logins, cookies, and extensions.

## Prerequisites

1. The Chrome extension **Open Browser Operator** must be installed and enabled.
2. The `obo` server must be running (`obo` or `obo server`).
3. If you are not using default `127.0.0.1:3333`, set extension popup `host` + `port` first (use `Save`, then `Reconnect`).

Check with:

```bash
obo status
```

`obo status` only checks connectivity; it does not auto-start the server.

If the server is not running, start it:

```bash
obo &
```

## Server URL Selection (Important)

`obo` defaults to `http://127.0.0.1:3333`. If the extension popup shows another endpoint (for example `ws://192.168.0.139:3334/ws`), use that server URL explicitly:

```bash
obo status --url http://192.168.0.139:3334
```

For multi-command sessions, set once:

```bash
export OBO_URL=http://192.168.0.139:3334
obo status
obo tabs
```

When popup host is LAN IP (`192.168.x.x` / `10.x.x.x`), start server with:

```bash
obo server --host 0.0.0.0 --port 3334
```

This allows both `127.0.0.1:<port>` and `<LAN_IP>:<port>` access.

Quick diagnostics:

- `ERR_CONNECTION_REFUSED`: wrong port/host or server not listening on that address.
- `ERR_SOCKS_CONNECTION_FAILED`: proxy path issue (common in fingerprint/proxy browsers).

### Conditional Prompting Policy (When to suggest `0.0.0.0`)

Do **not** suggest `0.0.0.0` by default. Suggest it only when one of these is true:

1. Extension popup endpoint uses LAN IP (for example `ws://192.168.x.x:<port>/ws`).
2. `obo status` works on `127.0.0.1:<port>` in terminal, but extension still cannot connect.
3. Extension logs show repeated `ERR_CONNECTION_REFUSED` for LAN-IP websocket endpoint.

When triggered, provide this exact operator guidance:

```bash
obo server --host 0.0.0.0 --port <PORT> --token <STRONG_TOKEN>
```

Then remind the user to align client settings:

```bash
export OBO_URL=http://<LAN_IP>:<PORT>
export OBO_TOKEN=<STRONG_TOKEN>
obo status
```

Security note to include whenever suggesting `0.0.0.0`:

- Binding `0.0.0.0` exposes OBO on LAN; always use `--token` and local firewall rules.

## Core Workflow

Every browser task follows this loop:

```
obo tabs              → pick a tabId (or create one with `obo new`)
obo snapshot <id> -i  → read the page (interactive elements only)
obo click/type/scroll → interact
obo snapshot <id> -i  → verify the result
```

Always re-snapshot after any interaction — element refs (`@e1`, `@e2`, ...) are invalidated when the page changes.
Each snapshot includes `snapshotId` for traceability.

## Commands

### Check Status

```bash
obo status
obo status --url http://127.0.0.1:3334
```

Returns connection status and active sessions. Use this to verify the extension is connected.

### List Tabs

```bash
obo tabs
```

Returns all open tabs with their `id`, `url`, and `title`. Pick the `id` for subsequent commands.

### Open New Tab

```bash
obo new                    # blank tab
obo new "https://github.com"  # navigate immediately
```

Returns the new tab's info including its `id`.

### Close Tab

```bash
obo close <tabId>
```

### Activate Tab

```bash
obo attach <tabId>
```

Brings the tab to the foreground and attaches the debugger.

### Navigate

```bash
obo open <tabId> "https://example.com"
obo navigate <tabId> "https://example.com"  # alias for open
```

Navigates an existing tab to a URL. Wait briefly, then snapshot to see the result.

### Snapshot (Accessibility Tree)

```bash
obo snapshot <tabId>       # full tree
obo snapshot <tabId> -i    # interactive elements only (recommended)
```

Returns a plain-text accessibility tree. With `-i`, only interactive elements (buttons, links, inputs, etc.) are shown, each labeled with a ref like `@e0`, `@e1`.

Example output:

```
document "GitHub"
  heading "Dashboard"
  link "Pull requests" @e0
  link "Issues" @e1
  textbox "Search or jump to..." @e2
  button "New repository" @e3
```

**Always use `-i`** unless you need the full page structure. It dramatically reduces output size.

### Extract (Normalized Page Content)

```bash
obo extract <tabId>                    # JSON (default)
obo extract <tabId> --format json
obo extract <tabId> --format md
```

Use `extract` for read-heavy tasks (summaries, lead discovery, content review).
Use `snapshot -i` for interaction-heavy tasks.

### Screenshot

```bash
obo screenshot <tabId>                 # save to temp file, print path (default)
obo screenshot <tabId> -o page.png     # save to specific file
obo screenshot <tabId> --base64        # output base64 to stdout
```

By default, screenshots are saved to `~/.obo/tmp/screenshots/` and the file path is printed. This is agent-friendly — you can use the Read tool to view the image directly.

Use `-o` to save to a specific location, or `--base64` (or `-b`) for programmatic use.

### Click

```bash
obo click <tabId> @e1          # click by ref
obo click <tabId> 500 300      # click by coordinates (x y)
```

Prefer refs over coordinates. Always re-snapshot after clicking — the page may have changed.

### Type

```bash
obo type <tabId> @e2 "hello world"           # type into element
obo type <tabId> @e2 "search query" --submit  # type and press Enter
```

The `--submit` flag presses Enter after typing — useful for search boxes and forms.

### Scroll

```bash
obo scroll <tabId>                  # scroll down (default: 500px)
obo scroll <tabId> --dy -500        # scroll up
obo scroll <tabId> --dy 500 --ref @e1  # scroll within element
obo scroll <tabId> --dx 300         # scroll right
```

### Wait

```bash
obo wait <tabId> --load [--timeout 10000]
obo wait <tabId> --idle [--timeout 10000] [--idle-time 500]
```

`wait` returns structured JSON fields (`ok`, `timedOut`, plus mode-specific metadata).

### Evaluate JavaScript

```bash
obo eval <tabId> "document.title"                    # direct expression
obo eval <tabId> -f /tmp/script.js                   # from file
obo eval <tabId> --stdin < script.js                 # from stdin
obo eval <tabId> -b "ZG9jdW1lbnQudGl0bGU="           # base64-encoded
```

Returns the result as JSON. Use for extracting data or performing actions not covered by other commands.

**Shell quoting issues?** Complex JavaScript with nested quotes can break in the shell. Use one of these alternatives:

- **`-f <file>`**: Read script from file (most reliable for complex code)
- **`--stdin`**: Pipe script via stdin: `cat script.js | obo eval <tabId> --stdin`
- **`-b <base64>`**: Base64-encode the script to bypass all shell escaping

## Ref Lifecycle

Refs (`@e0`, `@e1`, ...) are assigned per-snapshot. They become **invalid** after:

- Any click, type, or scroll that changes the page
- Navigation (`obo open`)
- Page-initiated navigation (e.g., clicking a link)

**Always re-snapshot** before using refs. Using stale refs will fail or target the wrong element.

## Error Codes and Recovery

Most failures return `{ error, code }`. Handle by `code`, not only message text.

- `EXTENSION_NOT_CONNECTED`: run `obo status` (or `obo status --url <popup-matched-http-url>`), ensure extension/server are active, then retry.
- `TAB_ID_REQUIRED`: run `obo tabs`, select a valid tab, retry.
- `TARGET_REQUIRED`: run fresh `obo snapshot <tabId> -i`, then retry with a new `@e*`.
- `URL_REQUIRED` / `TEXT_REQUIRED` / `FILES_REQUIRED` / `EXPRESSION_REQUIRED`: fix payload and retry.
- `REQUEST_TIMEOUT`: retry once with smaller scope.
- `INTERNAL_ERROR`: stop and report route + payload summary.

Reference: `docs/ERROR_CODES.md`.

## Output Formats

| Command | Output |
|---------|--------|
| `snapshot` | Plain text (accessibility tree) |
| `extract --format md` | Plain text (Markdown) |
| `screenshot` | File path (default) or base64 (with `--base64`) |
| `tabs` | JSON array |
| `status` | JSON object |
| All others | JSON object |

## Tips

- **Start with `obo tabs`** to see what's available before interacting.
- **Always use `-i`** with snapshot to keep output small and focused.
- **Re-snapshot after every interaction** — refs change when the page changes.
- **Use `obo new` + `obo open`** instead of navigating in existing tabs if you don't want to disrupt the user's browsing.
- **Use `--submit`** with `obo type` for search boxes to avoid a separate Enter keystroke.
- **Check `obo status`** first if commands fail — the extension may be disconnected.
- **Multiple interactions?** Do them one at a time: act → snapshot → verify → next action.

## Example: Check GitHub Notifications

```bash
obo tabs                           # find GitHub tab or...
obo new "https://github.com/notifications"  # open notifications
# wait a moment for page load
obo snapshot <tabId> -i            # see notification links
obo click <tabId> @e2              # click a notification
obo snapshot <tabId> -i            # read the content
```

## Example: Fill a Form

```bash
obo snapshot <tabId> -i            # see form fields
obo click <tabId> @e1              # focus first field
obo type <tabId> @e1 "John Doe"   # fill name
obo type <tabId> @e2 "john@example.com"  # fill email
obo click <tabId> @e5              # click submit
obo snapshot <tabId> -i            # verify result
```
