import type {
  CommandRequestMessage,
  ServerToExtensionMessage,
  CommandResponseMessage,
  SessionUpdateMessage,
} from "@obo/shared";
import { WsClient } from "./ws-client";
import { DebuggerManager } from "./debugger-manager";
import { CdpCommands } from "./cdp-commands";
import { SnapshotManager } from "./snapshot";
import { TabManager } from "./tab-manager";
import { WaitManager } from "./wait-manager";

const WS_URL = "ws://127.0.0.1:3333/ws";

// --- Managers ---

const tabManager = new TabManager();

const debuggerMgr = new DebuggerManager(() => {
  broadcastSessions();
  debuggerMgr.persistSessions();
});

const cdp = new CdpCommands(debuggerMgr);
const waitManager = new WaitManager(debuggerMgr);
cdp.setWaitManager(waitManager);
const snapshot = new SnapshotManager(debuggerMgr);

// --- WebSocket ---

function broadcastSessions(): void {
  const msg: SessionUpdateMessage = {
    id: crypto.randomUUID(),
    type: "session:update",
    sessions: debuggerMgr.getSessions(),
  };
  wsClient.send(msg);
  updateBadge();
}

function updateBadge(): void {
  const count = debuggerMgr.getSessions().length;
  chrome.action.setBadgeText({ text: count > 0 ? String(count) : "" });
  chrome.action.setBadgeBackgroundColor({ color: count > 0 ? "#16a34a" : "#666666" });
  chrome.action.setTitle({
    title: count > 0
      ? `OBO: ${count} tab${count > 1 ? "s" : ""} attached`
      : "Open Browser Operator",
  });
}

// Send a message to the content script (for status bar)
function notifyContentScript(tabId: number, action: string, extra?: object): void {
  chrome.tabs.sendMessage(tabId, { source: "obo", action, ...extra }).catch(() => {
    // Content script may not be loaded yet, ignore
  });
}

// Attach a tab: debugger + tab group + status bar
async function attachTab(tabId: number): Promise<void> {
  await debuggerMgr.attach(tabId);
  await waitManager.setupListeners(tabId);
  await tabManager.addToGroup(tabId);
  // Inject content script for status bar
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["src/content/index.ts"],
    });
  } catch {
    // May fail on restricted pages
  }
  notifyContentScript(tabId, "showBar");
}

// Detach a tab: debugger + tab group + status bar
async function detachTab(tabId: number): Promise<void> {
  notifyContentScript(tabId, "hideBar");
  waitManager.cleanup(tabId);
  await debuggerMgr.detach(tabId);
  await tabManager.removeFromGroup(tabId);
  await tabManager.cleanupGroup();
}

async function handleServerMessage(msg: ServerToExtensionMessage): Promise<void> {
  if (msg.type !== "command:request") return;

  const cmdMsg = msg as CommandRequestMessage;
  const { requestId, command } = cmdMsg;

  let result: unknown;
  let error: string | undefined;

  try {
    switch (command.action) {
      case "tabs:list":
        result = await tabManager.listTabs();
        break;

      case "tab:new": {
        const newTab = await tabManager.newTab(command.url);
        await attachTab(newTab.id);
        result = newTab;
        break;
      }

      case "tab:close": {
        await detachTab(command.tabId);
        await tabManager.closeTab(command.tabId);
        result = { ok: true };
        break;
      }

      case "tab:activate":
        if (!debuggerMgr.isAttached(command.tabId)) {
          await attachTab(command.tabId);
        }
        result = { ok: true };
        break;

      case "debugger:attach":
        await attachTab(command.tabId);
        result = { ok: true };
        break;

      case "debugger:detach":
        await detachTab(command.tabId);
        result = { ok: true };
        break;

      case "screenshot":
        result = await cdp.screenshot(command.tabId, command.format, command.quality);
        break;

      case "snapshot":
        result = await snapshot.takeSnapshot(command.tabId, command.interactiveOnly);
        break;

      case "navigate":
        await cdp.navigate(command.tabId, command.url);
        result = { ok: true };
        break;

      case "click": {
        const { tabId } = command;
        if (command.ref) {
          const refInfo = snapshot.getRefMap(tabId).get(command.ref);
          if (!refInfo) {
            throw new Error(
              `Ref "${command.ref}" not found. Take a new snapshot first.`,
            );
          }
          const coords = await cdp.resolveNodeCoordinates(tabId, refInfo.backendNodeId);
          await cdp.clickCoordinates(tabId, coords.x, coords.y);
        } else if (command.x != null && command.y != null) {
          await cdp.clickCoordinates(tabId, command.x, command.y);
        } else {
          throw new Error("click requires either ref or x,y coordinates");
        }
        result = { ok: true };
        break;
      }

      case "type": {
        const { tabId } = command;
        if (command.ref) {
          const refInfo = snapshot.getRefMap(tabId).get(command.ref);
          if (!refInfo) {
            throw new Error(`Ref "${command.ref}" not found. Take a new snapshot first.`);
          }
          await cdp.clearAndType(tabId, refInfo.backendNodeId, command.text);
        } else {
          await cdp.typeText(tabId, command.text);
        }
        if (command.submit) {
          await cdp.pressEnter(tabId);
        }
        result = { ok: true };
        break;
      }

      case "scroll": {
        const { tabId } = command;
        if (command.ref) {
          const refInfo = snapshot.getRefMap(tabId).get(command.ref);
          if (!refInfo) {
            throw new Error(`Ref "${command.ref}" not found. Take a new snapshot first.`);
          }
          const coords = await cdp.resolveNodeCoordinates(tabId, refInfo.backendNodeId);
          await cdp.scroll(tabId, command.deltaX ?? 0, command.deltaY ?? 0, coords.x, coords.y);
        } else {
          await cdp.scroll(tabId, command.deltaX ?? 0, command.deltaY ?? 0);
        }
        result = { ok: true };
        break;
      }

      case "evaluate":
        result = await cdp.evaluate(command.tabId, command.expression);
        break;

      case "extract":
        result = await cdp.extract(command.tabId, command.format ?? "json");
        break;

      case "upload": {
        const { tabId, files, ref } = command;
        if (ref) {
          const refInfo = snapshot.getRefMap(tabId).get(ref);
          if (!refInfo) {
            throw new Error(`Ref "${ref}" not found. Take a new snapshot first.`);
          }
          await cdp.setFileInputFiles(tabId, files, refInfo.backendNodeId);
        } else {
          await cdp.setFileInputFiles(tabId, files);
        }
        result = { ok: true, files };
        break;
      }

      case "wait:load": {
        const { tabId, timeout = 10000 } = command;
        const waitResult = await waitManager.waitForPageLoad(tabId, timeout);
        result = { ok: !waitResult.timedOut, ...waitResult };
        break;
      }

      case "wait:idle": {
        const { tabId, timeout = 10000, idleTime = 500 } = command;
        const waitResult = await waitManager.waitForNetworkIdle(tabId, timeout, idleTime);
        result = { ok: !waitResult.timedOut, ...waitResult };
        break;
      }

      default:
        error = `Unknown command: ${(command as { action: string }).action}`;
    }
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
  }

  const response: CommandResponseMessage = {
    id: crypto.randomUUID(),
    type: "command:response",
    requestId,
    result,
    error,
  };
  wsClient.send(response);
}

const wsClient = new WsClient(
  WS_URL,
  (msg) => handleServerMessage(msg),
  (connected) => {
    console.log(`[OBO] Connection status: ${connected}`);
    if (connected) {
      wsClient.send({
        id: crypto.randomUUID(),
        type: "hello",
        extensionVersion: chrome.runtime.getManifest().version,
      });
      broadcastSessions();
    }
  },
);

// --- Startup ---

async function init(): Promise<void> {
  console.log("[OBO] Service worker starting (debugger + tab group mode)");
  await debuggerMgr.restoreSessions();
  wsClient.connect();
}

init();

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") {
    if (chrome.action.openPopup) {
      chrome.action.openPopup().catch(() => {
        chrome.tabs.create({ url: chrome.runtime.getURL("src/popup/index.html") });
      });
    } else {
      chrome.tabs.create({ url: chrome.runtime.getURL("src/popup/index.html") });
    }
  }
});

// --- Message handling from popup + content script ---

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Handle stop from content script status bar
  if (message.type === "obo:detach:self" && sender.tab?.id) {
    detachTab(sender.tab.id)
      .then(() => sendResponse({ ok: true }))
      .catch((err: Error) => sendResponse({ error: err.message }));
    return true;
  }

  // Ignore other content script messages
  if (sender.tab) return false;

  if (message.type === "obo:getStatus") {
    sendResponse({
      connected: wsClient.connected,
      sessions: debuggerMgr.getSessions(),
    });
    return false;
  }

  if (message.type === "obo:attach") {
    attachTab(message.tabId)
      .then(() => sendResponse({ ok: true }))
      .catch((err: Error) => sendResponse({ error: err.message }));
    return true;
  }

  if (message.type === "obo:detach") {
    detachTab(message.tabId)
      .then(() => sendResponse({ ok: true }))
      .catch((err: Error) => sendResponse({ error: err.message }));
    return true;
  }

  return false;
});
