# @agenthand/obo

Control your real Chrome browser via CLI. Let AI agents use your logged-in sessions, cookies, and extensions.

Unlike headless browsers, OBO operates your actual Chrome with all your logins intact.

## Quick Start

```bash
# Start the server
npx @agenthand/obo

# In another terminal
obo tabs                    # List open tabs
obo snapshot <tabId> -i     # Get interactive elements
obo click <tabId> @e1       # Click an element
obo type <tabId> @e2 "hi"   # Type into a field
```

## Requirements

- Chrome with the [Open Browser Operator extension](https://github.com/agenthand/obo) installed
- Node.js 18+

## Commands

| Command | Description |
|---------|-------------|
| `obo status` | Check connection status |
| `obo tabs` | List open tabs |
| `obo new [url]` | Open a new tab |
| `obo close <tabId>` | Close a tab |
| `obo attach <tabId>` | Activate a tab |
| `obo snapshot <tabId> [-i]` | Get accessibility tree (-i: interactive only) |
| `obo screenshot <tabId> [-o file]` | Take a screenshot |
| `obo open <tabId> <url>` | Navigate to URL |
| `obo click <tabId> <ref\|x> [y]` | Click element or coordinates |
| `obo type <tabId> <ref> "text"` | Type into an element |
| `obo scroll <tabId> [--dy N]` | Scroll the page |
| `obo eval <tabId> "expr"` | Evaluate JavaScript |

## Claude Code Skill

```bash
npx @anthropic-ai/tessl i agenthand/obo
```

## License

MIT
