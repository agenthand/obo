#!/usr/bin/env node

import { createServer } from "../src/server.js";
import { SUBCOMMANDS, runCommand } from "../src/cli/index.js";

function printHelp() {
  console.log(`
  open-browser-operator (obo) - Control your browser via HTTP API

  Usage:
    obo [options]                   Start the server
    obo server [options]            Start the server (explicit)
    obo <command> [args]            Run a CLI command

  Server options:
    --port <port>     Port to listen on (default: 3333)
    --host <host>     Host to bind to (default: 127.0.0.1)
    --token <token>   Enable Bearer token authentication
    --verbose         Enable verbose logging

  Commands:
    status                        Connection status + sessions
    doctor                        Diagnose server and extension connection
    tabs                          List open tabs
    new [url] [--group name]      Open a new grouped tab
    close <tabId>                 Close a tab
    attach <tabId> [--group name] Activate and group a tab
    snapshot <tabId> [-i]         Accessibility tree (-i: interactive only)
    extract <tabId> [--format]    Extract page content (json|md)
    screenshot <tabId> [-o file]  Take a screenshot
    open <tabId> <url>            Navigate to URL
    click <tabId> <ref|x> [y]    Click element or coordinates
    type <tabId> <ref> "text"     Type into an element
    scroll <tabId> [--dy N]       Scroll the page
    wait <tabId> --load|--idle    Wait for page load/network idle
    eval <tabId> "expression"     Evaluate JavaScript

  Command options:
    --url <url>                   Server URL (default: http://127.0.0.1:3333)

  Environment:
    OBO_URL                       Server URL override
    OBO_TOKEN                     Bearer token for authentication

  -h, --help        Show this help message
`);
}

function parseServerArgs(args: string[]) {
  const options = {
    port: 3333,
    host: "127.0.0.1",
    token: undefined as string | undefined,
    verbose: false,
  };

  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case "--port":
        options.port = parseInt(args[++i], 10);
        break;
      case "--host":
        options.host = args[++i];
        break;
      case "--token":
        options.token = args[++i];
        break;
      case "--verbose":
        options.verbose = true;
        break;
      case "-h":
      case "--help":
        printHelp();
        process.exit(0);
    }
  }

  return options;
}

const firstArg = process.argv[2];

if (firstArg === "-h" || firstArg === "--help") {
  printHelp();
  process.exit(0);
} else if (!firstArg || firstArg.startsWith("--") || !SUBCOMMANDS.has(firstArg)) {
  // No arg, flag arg, or unknown command → start server (backward compatible)
  const options = parseServerArgs(process.argv.slice(2));
  createServer(options).catch((err) => {
    console.error("Failed to start:", err);
    process.exit(1);
  });
} else if (firstArg === "server") {
  // Explicit `obo server [--port ...]`
  const options = parseServerArgs(process.argv.slice(3));
  createServer(options).catch((err) => {
    console.error("Failed to start:", err);
    process.exit(1);
  });
} else {
  // CLI command mode
  runCommand(firstArg, process.argv.slice(3));
}
