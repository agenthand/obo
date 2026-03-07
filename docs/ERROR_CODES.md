# OBO Error Codes

This document defines machine-friendly error codes returned by the OBO server.
Use these codes for deterministic recovery logic in agent prompts and tooling.

## Response Shape

```json
{
  "error": "human-readable message",
  "code": "ERROR_CODE"
}
```

## Codes

| Code | Typical Route(s) | Meaning | Recommended Recovery |
|---|---|---|---|
| `EXTENSION_NOT_CONNECTED` | Most routes (`/tabs`, `/snapshot`, `/click`, etc.) | Server has no active extension WebSocket | Start/enable extension, ensure `obo` server is running, retry after `obo status` shows connected |
| `TAB_ID_REQUIRED` | `/snapshot`, `/extract`, `/wait/*`, `/tab/*`, `/click`, `/type`, `/scroll`, `/upload`, `/navigate` | Request missing tab ID | Call `obo tabs` and pass a valid tab ID |
| `TARGET_REQUIRED` | `/click` | Missing click target (`ref` or `x,y`) | Re-run `obo snapshot <tabId> -i`, choose a fresh `@e*` ref, retry |
| `URL_REQUIRED` | `/navigate` | Missing URL in navigation request | Provide full URL and retry |
| `TEXT_REQUIRED` | `/type` | Missing text payload | Provide non-empty text and retry |
| `EXPRESSION_REQUIRED` | `/evaluate` | Missing JS expression | Provide expression, file, stdin, or base64 input |
| `FILES_REQUIRED` | `/upload` | Missing or empty files array | Provide one or more file paths and retry |
| `REQUEST_TIMEOUT` | `/evaluate` (currently) | Command exceeded timeout window | Retry with simpler/smaller operation or break task into smaller steps |
| `INTERNAL_ERROR` | `/evaluate` (currently) | Unexpected server-side failure | Retry once; if persistent, capture route + payload + logs for debugging |

## Agent Recovery Policy

Recommended decision tree:

1. If `code=EXTENSION_NOT_CONNECTED`: run `obo status`, then ask user to open/enable extension if still disconnected.
2. If `code=TAB_ID_REQUIRED`: run `obo tabs`, pick target tab, retry.
3. If `code=TARGET_REQUIRED`: run fresh `obo snapshot <tabId> -i`, then retry with new `@e*`.
4. If `code=REQUEST_TIMEOUT`: retry once with reduced scope.
5. If `code=INTERNAL_ERROR` or unknown code: stop and report route + payload summary.
