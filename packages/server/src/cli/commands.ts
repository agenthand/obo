import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { api } from "./api.js";

// ── status ──────────────────────────────────────────────────
export async function status() {
  const data = await api("/status");
  console.log(JSON.stringify(data, null, 2));
}

// ── tabs ────────────────────────────────────────────────────
export async function tabs() {
  const data = await api("/tabs");
  console.log(JSON.stringify(data, null, 2));
}

// ── new [url] ───────────────────────────────────────────────
export async function newTab(args: string[]) {
  const url = args[0];
  const data = await api("/tab/new", { body: url ? { url } : {} });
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
  const tabId = requireTabId(args[0]);
  const data = await api("/tab/activate", { body: { tabId } });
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

// ── screenshot <tabId> [-o file] ────────────────────────────
export async function screenshot(args: string[]) {
  const tabId = requireTabId(args[0]);
  const rest = args.slice(1);
  const oIdx = rest.indexOf("-o");
  const outFile = oIdx !== -1 ? rest[oIdx + 1] : undefined;

  const buf = (await api(`/screenshot?tabId=${tabId}`)) as Buffer;

  if (outFile) {
    writeFileSync(outFile, buf);
    console.log(outFile);
  } else {
    // base64 to stdout
    process.stdout.write(buf.toString("base64"));
    process.stdout.write("\n");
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

// ── eval <tabId> "expression" ───────────────────────────────
export async function evaluate(args: string[]) {
  const tabId = requireTabId(args[0]);
  const expression = args[1];
  if (!expression) die("Usage: obo eval <tabId> \"expression\"");
  const data = await api("/evaluate", { body: { tabId, expression } });
  console.log(JSON.stringify(data, null, 2));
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

// ── helpers ─────────────────────────────────────────────────
function requireTabId(raw: string | undefined): number {
  if (!raw) die("tabId is required");
  const n = parseInt(raw!, 10);
  if (isNaN(n)) die(`Invalid tabId: ${raw}`);
  return n;
}

function die(msg: string): never {
  console.error(`Error: ${msg}`);
  process.exit(1);
}
