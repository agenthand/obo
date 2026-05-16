# Troubleshooting

OBO is designed for the simple path first:

```bash
npx @agenthand/obo
```

Then install and enable the Open Browser Operator extension in the Chromium browser you want the agent to control.

## Extension Shows Disconnected

Run:

```bash
obo doctor
obo status
```

If the server is not running, start it:

```bash
npx @agenthand/obo
```

If the server is running but the extension still shows disconnected, open the extension popup and click `Reconnect`.

## Port Is Already In Use

If port `3333` is already occupied, choose another port:

```bash
obo server --port 3335
```

Then open the extension popup, expand `Advanced`, set:

```text
Host: 127.0.0.1
Port: 3335
```

For CLI commands, point to the same server:

```bash
obo status --url http://127.0.0.1:3335
```

For a longer session:

```bash
set OBO_URL=http://127.0.0.1:3335
```

Use `export OBO_URL=...` on macOS/Linux shells.

## Browser Cannot Reach Localhost

Some Chromium environments have a different view of `localhost` than your terminal. When that happens, the server may be reachable from your terminal but not from the extension.

First try the explicit loopback address:

```text
Host: 127.0.0.1
Port: 3333
```

If the browser runs in an isolated profile, container, virtual machine, or another network namespace, use an address that browser can reach. For example, start the server on all local interfaces:

```bash
obo server --host 0.0.0.0 --port 3335
```

Then set the extension Advanced host to the reachable machine address, for example:

```text
Host: 192.168.1.20
Port: 3335
```

Use this only on a trusted local network, and switch back to `127.0.0.1` when you do not need LAN access.

## Multiple Chromium Browsers Or Profiles

OBO controls the browser where the extension is installed and connected.

For most users, install the extension only in the browser/profile you want to control.

For advanced local testing, run one OBO server per browser/profile on a different port, then set each extension popup to the matching port.

Example:

```bash
obo server --port 3333
obo server --port 3335
```

Then call the target server explicitly:

```bash
obo tabs --url http://127.0.0.1:3335
```

## IPv6 Or Localhost Resolution Issues

If `localhost` resolves unexpectedly, use `127.0.0.1` in both the extension popup and CLI URL.

The default OBO settings already use `127.0.0.1`.

## Proxy Or Network Policy Issues

If the browser has a proxy, corporate policy, container network, or local firewall in the path, make sure WebSocket connections to the OBO server address are allowed.

The extension connects to:

```text
ws://<host>:<port>/ws
```

The CLI connects to:

```text
http://<host>:<port>
```
