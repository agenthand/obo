---
name: obo
description: Control the user's real Chrome browser. Use when tasks need the user's
  logged-in sessions, cookies, or bookmarks — things a headless browser cannot access.
  Triggers: "open a website", "click a button", "fill a form", "take a screenshot",
  "check my email", "browse as me", or any task requiring the user's authenticated browser.
allowed-tools: Bash(obo:*)
---

# obo — Open Browser Operator

Control the user's real Chrome browser via CLI. The browser keeps all logins, cookies, and extensions.

## Prerequisites

1. The Chrome extension **Open Browser Operator** must be installed and enabled.
2. The `obo` server must be running (`obo` or `obo server`).

Check with:

```bash
obo status
```

If the server is not running, start it:

```bash
obo &
```

## Core Workflow

Every browser task follows this loop:

```
obo tabs              → pick a tabId (or create one with `obo new`)
obo snapshot <id> -i  → read the page (interactive elements only)
obo click/type/scroll → interact
obo snapshot <id> -i  → verify the result
```

Always re-snapshot after any interaction — element refs (`@e1`, `@e2`, ...) are invalidated when the page changes.

## Commands

### Check Status

```bash
obo status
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

### Screenshot

```bash
obo screenshot <tabId> -o page.png    # save to file
obo screenshot <tabId>                 # base64 to stdout
```

Use screenshots when you need visual context. Save to file with `-o` for inspection.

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

### Evaluate JavaScript

```bash
obo eval <tabId> "document.title"
obo eval <tabId> "document.querySelectorAll('a').length"
```

Returns the result as JSON. Use for extracting data or performing actions not covered by other commands.

## Ref Lifecycle

Refs (`@e0`, `@e1`, ...) are assigned per-snapshot. They become **invalid** after:

- Any click, type, or scroll that changes the page
- Navigation (`obo open`)
- Page-initiated navigation (e.g., clicking a link)

**Always re-snapshot** before using refs. Using stale refs will fail or target the wrong element.

## Output Formats

| Command | Output |
|---------|--------|
| `snapshot` | Plain text (accessibility tree) |
| `screenshot` | Binary PNG (with `-o`) or base64 |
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
