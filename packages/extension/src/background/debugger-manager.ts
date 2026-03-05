import type { SessionInfo } from "@obo/shared";

interface DebuggerSession {
  tabId: number;
  attached: boolean;
  url: string;
  title: string;
  domainsEnabled: boolean;
}

export class DebuggerManager {
  private sessions = new Map<number, DebuggerSession>();
  private onSessionsChanged: () => void;

  constructor(onSessionsChanged: () => void) {
    this.onSessionsChanged = onSessionsChanged;

    // Listen for debugger detach (user closed banner, tab crashed, etc.)
    chrome.debugger.onDetach.addListener((source, reason) => {
      if (source.tabId != null) {
        console.log(`[OBO] Debugger detached from tab ${source.tabId}: ${reason}`);
        this.sessions.delete(source.tabId);
        this.updateBadge();
        this.onSessionsChanged();
      }
    });

    // Listen for tab removal
    chrome.tabs.onRemoved.addListener((tabId) => {
      if (this.sessions.has(tabId)) {
        console.log(`[OBO] Tab ${tabId} closed, cleaning session`);
        this.sessions.delete(tabId);
        this.updateBadge();
        this.onSessionsChanged();
      }
    });

    // Listen for tab URL changes to update session info
    chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
      const session = this.sessions.get(tabId);
      if (!session) return;

      if (changeInfo.url) session.url = changeInfo.url;
      if (changeInfo.title) session.title = changeInfo.title;

      // When a page finishes loading, re-enable CDP domains
      if (changeInfo.status === "complete" && session.attached) {
        this.enableDomains(tabId).catch((err) => {
          console.error(`[OBO] Failed to re-enable domains on tab ${tabId}:`, err);
        });
        this.onSessionsChanged();
      }
    });
  }

  async attach(tabId: number): Promise<void> {
    if (this.sessions.get(tabId)?.attached) return;

    await chrome.debugger.attach({ tabId }, "1.3");

    const tab = await chrome.tabs.get(tabId);
    const session: DebuggerSession = {
      tabId,
      attached: true,
      url: tab.url || "",
      title: tab.title || "",
      domainsEnabled: false,
    };
    this.sessions.set(tabId, session);

    await this.enableDomains(tabId);
    this.updateBadge();
    this.onSessionsChanged();
  }

  async detach(tabId: number): Promise<void> {
    const session = this.sessions.get(tabId);
    if (!session?.attached) return;

    try {
      await chrome.debugger.detach({ tabId });
    } catch {
      // Already detached
    }
    this.sessions.delete(tabId);
    this.updateBadge();
    this.onSessionsChanged();
  }

  async sendCommand(tabId: number, method: string, params?: object): Promise<unknown> {
    const session = this.sessions.get(tabId);
    if (!session?.attached) {
      throw new Error(`Tab ${tabId} is not attached`);
    }
    return chrome.debugger.sendCommand({ tabId }, method, params);
  }

  getSessions(): SessionInfo[] {
    return Array.from(this.sessions.values()).map((s) => ({
      tabId: s.tabId,
      url: s.url,
      title: s.title,
      attached: s.attached,
    }));
  }

  isAttached(tabId: number): boolean {
    return this.sessions.get(tabId)?.attached ?? false;
  }

  private updateBadge(): void {
    const count = this.sessions.size;
    const text = count > 0 ? String(count) : "";
    const color = count > 0 ? "#16a34a" : "#666666";

    chrome.action.setBadgeText({ text });
    chrome.action.setBadgeBackgroundColor({ color });
    chrome.action.setTitle({
      title: count > 0
        ? `OBO: ${count} tab${count > 1 ? "s" : ""} attached`
        : "Open Browser Operator",
    });
  }

  private async enableDomains(tabId: number): Promise<void> {
    const session = this.sessions.get(tabId);
    if (!session) return;

    await Promise.all([
      chrome.debugger.sendCommand({ tabId }, "Page.enable"),
      chrome.debugger.sendCommand({ tabId }, "DOM.enable"),
      chrome.debugger.sendCommand({ tabId }, "Accessibility.enable"),
      chrome.debugger.sendCommand({ tabId }, "Runtime.enable"),
    ]);
    session.domainsEnabled = true;
  }

  // Restore sessions after service worker restart
  async restoreSessions(): Promise<void> {
    const stored = await chrome.storage.session.get(["obo_sessions"]);
    const tabIds: number[] = stored.obo_sessions || [];

    for (const tabId of tabIds) {
      try {
        // Check if tab still exists
        const tab = await chrome.tabs.get(tabId);
        if (!tab) continue;

        // Check if debugger is still attached by trying to send a command
        try {
          await chrome.debugger.sendCommand({ tabId }, "Runtime.evaluate", {
            expression: "1",
          });
          // Still attached, restore session
          this.sessions.set(tabId, {
            tabId,
            attached: true,
            url: tab.url || "",
            title: tab.title || "",
            domainsEnabled: false,
          });
          await this.enableDomains(tabId);
        } catch {
          // Not attached anymore, skip
        }
      } catch {
        // Tab doesn't exist, skip
      }
    }

    if (this.sessions.size > 0) {
      this.onSessionsChanged();
    }
  }

  async persistSessions(): Promise<void> {
    const tabIds = Array.from(this.sessions.keys());
    await chrome.storage.session.set({ obo_sessions: tabIds });
  }
}
