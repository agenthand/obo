import {
  status,
  doctor,
  tabs,
  newTab,
  close,
  attach,
  snapshot,
  screenshot,
  open,
  click,
  type,
  scroll,
  evaluate,
  extract,
  upload,
  wait,
} from "./commands.js";

const COMMANDS: Record<string, (args: string[]) => Promise<void>> = {
  status: () => status(),
  doctor: () => doctor(),
  tabs: () => tabs(),
  new: (args) => newTab(args),
  close: (args) => close(args),
  attach: (args) => attach(args),
  snapshot: (args) => snapshot(args),
  screenshot: (args) => screenshot(args),
  open: (args) => open(args),
  navigate: (args) => open(args),   // alias for open
  click: (args) => click(args),
  type: (args) => type(args),
  scroll: (args) => scroll(args),
  eval: (args) => evaluate(args),
  extract: (args) => extract(args),
  upload: (args) => upload(args),
  wait: (args) => wait(args),
};

export const SUBCOMMANDS = new Set(Object.keys(COMMANDS));

export async function runCommand(name: string, args: string[]) {
  const fn = COMMANDS[name];
  if (!fn) {
    console.error(`Unknown command: ${name}`);
    printUsage();
    process.exit(1);
  }

  // Handle --url flag for any command
  const urlIdx = args.indexOf("--url");
  if (urlIdx !== -1) {
    process.env.OBO_URL = args[urlIdx + 1];
    args.splice(urlIdx, 2);
  }

  try {
    await fn(args);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`Error: ${msg}`);
    process.exit(1);
  }
}

function printUsage() {
  console.log(`
  obo <command> [args]

  Commands:
    status                        Connection status + sessions
    doctor                        Diagnose server and extension connection
    tabs                          List open tabs
    new [url] [--group name]      Open a new grouped tab
    close <tabId>                 Close a tab
    attach <tabId> [--group name] Activate and group a tab
    snapshot <tabId> [-i]         Accessibility tree (-i: interactive only)
    screenshot <tabId> [-o file]  Take a screenshot
    open <tabId> <url>            Navigate to URL
    navigate <tabId> <url>        Navigate to URL (alias for open)
    click <tabId> <ref|x> [y]    Click element or coordinates
    type <tabId> <ref> "text"     Type into an element
    scroll <tabId> [--dy N]       Scroll the page
    eval <tabId> "expression"     Evaluate JavaScript
    eval <tabId> -b <base64>      Eval base64-encoded script
    eval <tabId> -f <file>        Eval script from file
    eval <tabId> --stdin          Eval script from stdin
    extract <tabId> [--format]    Extract page content (json|md)
    upload <tabId> [ref] <file>  Upload file to input element
    wait <tabId> --load|--idle   Wait for page state

  Options:
    --url <url>                   Server URL (default: http://127.0.0.1:3333)

  Environment:
    OBO_URL                       Server URL override
    OBO_TOKEN                     Bearer token for authentication
`);
}
