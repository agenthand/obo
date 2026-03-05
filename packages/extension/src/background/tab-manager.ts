import type { TabInfo } from "@obo/shared";

const GROUP_TITLE = "🌐 OBO";
const GROUP_COLOR = "blue" as chrome.tabGroups.ColorEnum;

export class TabManager {
  private groupId: number | null = null;

  async listTabs(): Promise<TabInfo[]> {
    const tabs = await chrome.tabs.query({});
    return tabs
      .filter((t) => t.id != null && t.url && !t.url.startsWith("chrome://"))
      .map((t) => ({
        id: t.id!,
        url: t.url || "",
        title: t.title || "",
        active: t.active || false,
        windowId: t.windowId,
      }));
  }

  async activateTab(tabId: number): Promise<void> {
    await chrome.tabs.get(tabId);
  }

  async newTab(url?: string): Promise<TabInfo> {
    const tab = await chrome.tabs.create({ url: url || "about:blank", active: false });
    return {
      id: tab.id!,
      url: tab.url || url || "about:blank",
      title: tab.title || "",
      active: false,
      windowId: tab.windowId,
    };
  }

  async closeTab(tabId: number): Promise<void> {
    await chrome.tabs.remove(tabId);
  }

  // --- Tab Group management ---

  async addToGroup(tabId: number): Promise<void> {
    const tab = await chrome.tabs.get(tabId);

    // Try to reuse existing group (may be lost after service worker restart)
    if (this.groupId != null) {
      try {
        await chrome.tabGroups.get(this.groupId);
      } catch {
        this.groupId = null;
      }
    }

    // Search for existing OBO group in the same window
    if (this.groupId == null) {
      const groups = await chrome.tabGroups.query({
        title: GROUP_TITLE,
        windowId: tab.windowId,
      });
      if (groups.length > 0) {
        this.groupId = groups[0].id;
      }
    }

    if (this.groupId != null) {
      await chrome.tabs.group({ tabIds: tabId, groupId: this.groupId });
    } else {
      this.groupId = await chrome.tabs.group({
        tabIds: tabId,
        createProperties: { windowId: tab.windowId },
      });
      await chrome.tabGroups.update(this.groupId, {
        title: GROUP_TITLE,
        color: GROUP_COLOR,
        collapsed: false,
      });
    }

    // Move tab to the leftmost position so OBO group stays at the start
    await chrome.tabs.move(tabId, { index: 0 });
  }

  async removeFromGroup(tabId: number): Promise<void> {
    try {
      await chrome.tabs.ungroup(tabId);
    } catch {
      // Tab might already be ungrouped or closed
    }
  }

  async collapseGroup(): Promise<void> {
    if (this.groupId != null) {
      try {
        await chrome.tabGroups.update(this.groupId, { collapsed: true });
      } catch {
        this.groupId = null;
      }
    }
  }

  async cleanupGroup(): Promise<void> {
    if (this.groupId != null) {
      try {
        // Check if group still has tabs
        const tabs = await chrome.tabs.query({ groupId: this.groupId });
        if (tabs.length === 0) {
          this.groupId = null;
        }
      } catch {
        this.groupId = null;
      }
    }
  }
}
