import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { homedir } from "node:os";
import { api, getBaseUrl } from "./api.js";

interface DoctorStatus {
  connected?: boolean;
  extensionVersion?: string | null;
  sessions?: unknown[];
}

// ── status ──────────────────────────────────────────────────
export async function status() {
  const data = await api("/status");
  console.log(JSON.stringify(data, null, 2));
}

export async function doctor() {
  console.log("OBO Doctor");
  console.log(`Server URL: ${getBaseUrl()}`);

  let data: DoctorStatus;
  try {
    data = await api("/status") as DoctorStatus;
  } catch (err) {
    process.exitCode = 1;
    const message = err instanceof Error ? err.message : String(err);
    console.log("Server: not reachable");
    console.log(`Details: ${message}`);
    console.log("");
    console.log("Next step:");
    console.log("  npx @agenthand/obo");
    return;
  }

  console.log("Server: running");

  if (!data.connected) {
    process.exitCode = 1;
    console.log("Extension: not connected");
    console.log("");
    console.log("Next steps:");
    console.log("  1. Make sure the Open Browser Operator extension is installed and enabled.");
    console.log("  2. Open the extension popup and click Reconnect.");
    console.log("  3. Keep the default 127.0.0.1:3333 unless you are using an advanced setup.");
    return;
  }

  const version = data.extensionVersion ? ` ${data.extensionVersion}` : "";
  const sessions = Array.isArray(data.sessions) ? data.sessions.length : 0;
  console.log(`Extension: connected${version}`);
  console.log(`Attached tabs: ${sessions}`);
  console.log("");
  console.log("OK: OBO is ready.");
}

// ── tabs ────────────────────────────────────────────────────
export async function tabs() {
  const data = await api("/tabs");
  console.log(JSON.stringify(data, null, 2));
}

// ── new [url] ───────────────────────────────────────────────
export async function newTab(args: string[]) {
  const parsed = takeStringOption(args, "--group");
  const url = parsed.args[0];
  const body: { url?: string; groupTitle?: string } = {};
  if (url) body.url = url;
  if (parsed.value) body.groupTitle = parsed.value;
  const data = await api("/tab/new", { body });
  console.log(JSON.stringify(data, null, 2));
}

// ── close <tabId> ───────────────────────────────────────────
export async function close(args: string[]) {
  const tabId = requireTabId(args[0]);
  const data = await api("/tab/close", { body: { tabId } });
  console.log(JSON.stringify(data, null, 2));
}

// ── attach <tabId> ──────────────────────────────────────────
export async function attach(args: string[]) {
  const parsed = takeStringOption(args, "--group");
  const tabId = requireTabId(parsed.args[0]);
  const body: { tabId: number; groupTitle?: string } = { tabId };
  if (parsed.value) body.groupTitle = parsed.value;
  const data = await api("/tab/activate", { body });
  console.log(JSON.stringify(data, null, 2));
}

// ── snapshot <tabId> [-i] ───────────────────────────────────
export async function snapshot(args: string[]) {
  const tabId = requireTabId(args[0]);
  const rest = args.slice(1);
  const interactive = rest.includes("-i");
  const qs = `tabId=${tabId}&format=text${interactive ? "&interactive=true" : ""}`;
  const text = await api(`/snapshot?${qs}`);
  // plain text output to stdout
  process.stdout.write(String(text));
  if (!String(text).endsWith("\n")) process.stdout.write("\n");
}

// ── screenshot <tabId> [-o file] [--base64] ─────────────────
export async function screenshot(args: string[]) {
  const tabId = requireTabId(args[0]);
  const rest = args.slice(1);
  const oIdx = rest.indexOf("-o");
  const outFile = oIdx !== -1 ? rest[oIdx + 1] : undefined;
  const wantBase64 = rest.includes("--base64") || rest.includes("-b");

  const buf = (await api(`/screenshot?tabId=${tabId}`)) as Buffer;

  if (wantBase64) {
    // Explicit base64 output for programmatic use
    process.stdout.write(buf.toString("base64"));
    process.stdout.write("\n");
  } else if (outFile) {
    writeFileSync(outFile, buf);
    console.log(outFile);
  } else {
    // Default: save to temp file, print path (agent-friendly)
    const dir = join(homedir(), ".obo", "tmp", "screenshots");
    mkdirSync(dir, { recursive: true });
    const name = `screenshot-${Date.now()}.png`;
    const savePath = join(dir, name);
    writeFileSync(savePath, buf);
    console.log(savePath);
  }
}

// ── open <tabId> <url> ──────────────────────────────────────
export async function open(args: string[]) {
  const tabId = requireTabId(args[0]);
  const url = args[1];
  if (!url) die("Usage: obo open <tabId> <url>");
  const data = await api("/navigate", { body: { tabId, url } });
  console.log(JSON.stringify(data, null, 2));
}

// ── click <tabId> <ref|x> [y] ───────────────────────────────
export async function click(args: string[]) {
  const tabId = requireTabId(args[0]);
  const second = args[1];
  if (!second) die("Usage: obo click <tabId> <ref|x> [y]");

  let body: { tabId: number; ref?: string; x?: number; y?: number };

  if (second.startsWith("@")) {
    // ref mode: obo click <tabId> @e1
    body = { tabId, ref: second };
  } else {
    // coordinate mode: obo click <tabId> <x> <y>
    const x = parseFloat(second);
    const y = parseFloat(args[2]);
    if (isNaN(x) || isNaN(y)) die("Invalid coordinates. Usage: obo click <tabId> <x> <y>");
    body = { tabId, x, y };
  }

  const data = await api("/click", { body });
  console.log(JSON.stringify(data, null, 2));
}

// ── type <tabId> <ref> "text" [--submit] ────────────────────
export async function type(args: string[]) {
  const tabId = requireTabId(args[0]);
  const ref = args[1];
  const text = args[2];
  if (!ref || text == null) die("Usage: obo type <tabId> <ref> \"text\"");

  const submit = args.includes("--submit");
  const body: { tabId: number; ref: string; text: string; submit?: boolean } = {
    tabId,
    ref,
    text,
  };
  if (submit) body.submit = true;

  const data = await api("/type", { body });
  console.log(JSON.stringify(data, null, 2));
}

// ── scroll <tabId> [--dy N] [--dx N] [--ref @e1] ───────────
export async function scroll(args: string[]) {
  const tabId = requireTabId(args[0]);
  const rest = args.slice(1);

  const body: { tabId: number; deltaX?: number; deltaY?: number; ref?: string } = { tabId };

  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === "--dy") body.deltaY = parseFloat(rest[++i]);
    else if (rest[i] === "--dx") body.deltaX = parseFloat(rest[++i]);
    else if (rest[i] === "--ref") body.ref = rest[++i];
  }

  // Default: scroll down one viewport
  if (body.deltaY == null && body.deltaX == null) {
    body.deltaY = 500;
  }

  const data = await api("/scroll", { body });
  console.log(JSON.stringify(data, null, 2));
}

// ── eval <tabId> [-b|-f|--stdin] "expression" ────────────────
export async function evaluate(args: string[]) {
  const tabId = requireTabId(args[0]);
  const rest = args.slice(1);

  let expression: string;

  if (rest.includes("--stdin")) {
    // Read from stdin: cat script.js | obo eval <tabId> --stdin
    const chunks: Buffer[] = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    expression = Buffer.concat(chunks).toString("utf-8");
  } else if (rest.includes("-f") || rest.includes("--file")) {
    // Read from file: obo eval <tabId> -f /tmp/script.js
    const fIdx = rest.indexOf("-f") !== -1 ? rest.indexOf("-f") : rest.indexOf("--file");
    const filePath = rest[fIdx + 1];
    if (!filePath) die("Usage: obo eval <tabId> -f <file>");
    expression = readFileSync(resolve(filePath), "utf-8");
  } else if (rest.includes("-b") || rest.includes("--base64")) {
    // Base64 encoded: obo eval <tabId> -b <base64>
    const bIdx = rest.indexOf("-b") !== -1 ? rest.indexOf("-b") : rest.indexOf("--base64");
    const encoded = rest[bIdx + 1];
    if (!encoded) die("Usage: obo eval <tabId> -b <base64-encoded-script>");
    expression = Buffer.from(encoded, "base64").toString("utf-8");
  } else {
    // Direct: obo eval <tabId> "expression"
    expression = rest.join(" ");
  }

  if (!expression) die("Usage: obo eval <tabId> \"expression\"");
  const data = await api("/evaluate", { body: { tabId, expression } });
  console.log(JSON.stringify(data, null, 2));
}

// ── extract <tabId> [--format json|md] ───────────────────────
export async function extract(args: string[]) {
  const tabId = requireTabId(args[0]);
  const rest = args.slice(1);

  let format: "json" | "md" = "json";
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === "--format" && rest[i + 1]) {
      const value = rest[i + 1];
      if (value === "json" || value === "md") {
        format = value;
      } else {
        die("Usage: obo extract <tabId> [--format json|md]");
      }
      i++;
    }
  }

  const result = await api(`/extract?tabId=${tabId}&format=${format}`);
  if (format === "md") {
    process.stdout.write(String(result));
    if (!String(result).endsWith("\n")) process.stdout.write("\n");
    return;
  }
  console.log(JSON.stringify(result, null, 2));
}

// ── upload <tabId> [ref] <file...> ───────────────────────────
export async function upload(args: string[]) {
  const tabId = requireTabId(args[0]);
  const rest = args.slice(1);
  if (rest.length === 0) die("Usage: obo upload <tabId> [ref] <file...>");

  let ref: string | undefined;
  let filePaths: string[];

  if (rest[0].startsWith("@")) {
    ref = rest[0];
    filePaths = rest.slice(1);
  } else {
    filePaths = rest;
  }

  if (filePaths.length === 0) die("At least one file path is required");

  // Resolve to absolute paths
  const files = filePaths.map((f) => resolve(f));

  const body: { tabId: number; files: string[]; ref?: string } = { tabId, files };
  if (ref) body.ref = ref;

  const data = await api("/upload", { body });
  console.log(JSON.stringify(data, null, 2));
}

// ── wait <tabId> [--load|--idle] [--timeout N] [--idle-time N] ──
export async function wait(args: string[]) {
  const tabId = requireTabId(args[0]);
  const rest = args.slice(1);

  let mode: "load" | "idle" | undefined;
  let timeout: number | undefined;
  let idleTime: number | undefined;

  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === "--load") mode = "load";
    else if (rest[i] === "--idle") mode = "idle";
    else if (rest[i] === "--timeout") timeout = parseInt(rest[++i], 10);
    else if (rest[i] === "--idle-time") idleTime = parseInt(rest[++i], 10);
  }

  if (!mode) die("Usage: obo wait <tabId> --load|--idle [--timeout N] [--idle-time N]");

  if (mode === "load") {
    const body: { tabId: number; timeout?: number } = { tabId };
    if (timeout) body.timeout = timeout;
    const data = await api("/wait/load", { body }) as {
      ok: boolean;
      timedOut?: boolean;
      fallbackUsed?: boolean;
    };
    console.log(data.timedOut ? "Page load wait timed out" : "Page load complete");
    console.log(JSON.stringify(data, null, 2));
  } else {
    const body: { tabId: number; timeout?: number; idleTime?: number } = { tabId };
    if (timeout) body.timeout = timeout;
    if (idleTime) body.idleTime = idleTime;
    const data = await api("/wait/idle", { body }) as {
      ok: boolean;
      timedOut?: boolean;
      observedRequests?: number;
      pendingRequests?: number;
    };
    console.log(data.timedOut ? "Network idle wait timed out" : "Network idle");
    console.log(JSON.stringify(data, null, 2));
  }
}

// ── helpers ─────────────────────────────────────────────────
function requireTabId(raw: string | undefined): number {
  if (!raw) die("tabId is required");
  const n = parseInt(raw!, 10);
  if (isNaN(n)) die(`Invalid tabId: ${raw}`);
  return n;
}

function takeStringOption(args: string[], name: string): { args: string[]; value?: string } {
  const nextArgs = [...args];
  const idx = nextArgs.indexOf(name);
  if (idx === -1) return { args: nextArgs };

  const value = nextArgs[idx + 1];
  if (!value || value.startsWith("--")) {
    die(`${name} requires a value`);
  }

  nextArgs.splice(idx, 2);
  return { args: nextArgs, value };
}

function die(msg: string): never {
  console.error(`Error: ${msg}`);
  process.exit(1);
}
