# Chrome Web Store Publishing Checklist

This checklist keeps OBO focused on the simple user promise: install the extension, run one local command, and let an agent use the browser you already use.

## Build Readiness

- `pnpm install`
- `pnpm -r build`
- `pnpm --filter @agenthand/obo test`
- Use Node.js `20.19+` or `22.12+` for Vite 7 compatibility.
- Confirm extension version in `packages/extension/manifest.json`.
- Confirm server version in `packages/server/package.json`.

## Package The Extension

Build:

```bash
pnpm --filter @obo/extension build
```

Zip the contents of:

```text
packages/extension/dist
```

Upload the zip to Chrome Web Store.

Do not upload old zip or tarball artifacts from the repository.

## Web Store Listing

Prepare:

- Extension name: Open Browser Operator
- Short description
- Detailed description
- 128x128 icon
- Screenshots of the popup, CLI, and controlled browser result
- Support URL or support email
- Privacy policy URL
- Public source repository URL

## Permission Justification

OBO currently uses:

- `debugger`: browser automation through Chrome DevTools Protocol
- `tabs`: list, open, close, and activate tabs
- `tabGroups`: group controlled tabs
- `storage`: save local connection settings

Comparable browser-control extensions may request a much wider permission set. OBO should stay narrower unless a feature truly needs more.

## Privacy Declaration

Use `docs/PRIVACY.md` as the source for the privacy policy.

Key points:

- OBO does not upload browser data to an OBO backend.
- OBO does not collect analytics by default.
- Browser content is returned only to the local tool or agent that calls the local server.
- OBO uses the user's existing browser state instead of copying cookies to a separate browser.

## Manual QA Before Submission

Test these flows:

- Fresh browser profile, default `127.0.0.1:3333`
- Existing profile with logged-in websites
- `obo doctor` when server is stopped, extension is disconnected, and extension is connected
- Extension pause, resume, and reconnect
- Alternate local port, for example `3335`
- Screenshot, snapshot, click, type, scroll, upload, extract, wait, and eval commands
- Server stopped while extension is enabled
- Extension disabled while server is running

Keep advanced LAN/network troubleshooting out of the main listing. Link to `docs/TROUBLESHOOTING.md` from support docs instead.
