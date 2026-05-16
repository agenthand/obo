import type { TabInfo } from "@obo/shared";

const DEFAULT_GROUP_TITLE = "OBO";
const GROUP_TITLE_PREFIX = "OBO: ";
const MAX_GROUP_TITLE_LENGTH = 64;
const GROUP_COLOR = "blue" as chrome.tabGroups.ColorEnum;

function normalizeGroupTitle(value?: string): string {
  const clean = value?.replace(/\s+/g, " ").trim();
  if (!clean) return DEFAULT_GROUP_TITLE;

  const prefixed = clean === DEFAULT_GROUP_TITLE || clean.startsWith(GROUP_TITLE_PREFIX)
    ? clean
    : `${GROUP_TITLE_PREFIX}${clean}`;

  if (prefixed.length <= MAX_GROUP_TITLE_LENGTH) return prefixed;
  return `${prefixed.slice(0, MAX_GROUP_TITLE_LENGTH - 3)}...`;
}

function groupKey(windowId: number, title: string): string {
  return `${windowId}:${title}`;
}

export class TabManager {
  private groupIds = new Map<string, number>();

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

  async addToGroup(tabId: number, groupTitle?: string): Promise<void> {
    const tab = await chrome.tabs.get(tabId);
    const title = normalizeGroupTitle(groupTitle);
    const key = groupKey(tab.windowId, title);
    let groupId = this.groupIds.get(key) ?? null;

    // Try to reuse existing group (may be lost after service worker restart)
    if (groupId != null) {
      try {
        await chrome.tabGroups.get(groupId);
      } catch {
        this.groupIds.delete(key);
        groupId = null;
      }
    }

    // Search for existing OBO group in the same window
    if (groupId == null) {
      const groups = await chrome.tabGroups.query({
        title,
        windowId: tab.windowId,
      });
      if (groups.length > 0) {
        groupId = groups[0].id;
        this.groupIds.set(key, groupId);
      }
    }

    if (groupId != null) {
      await chrome.tabs.group({ tabIds: tabId, groupId });
    } else {
      groupId = await chrome.tabs.group({
        tabIds: tabId,
        createProperties: { windowId: tab.windowId },
      });
      this.groupIds.set(key, groupId);
      await chrome.tabGroups.update(groupId, {
        title,
        color: GROUP_COLOR,
        collapsed: false,
      });
    }

    // Move tab to the leftmost position so OBO groups stay at the start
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
    for (const [key, groupId] of this.groupIds) {
      try {
        await chrome.tabGroups.update(groupId, { collapsed: true });
      } catch {
        this.groupIds.delete(key);
      }
    }
  }

  async cleanupGroup(): Promise<void> {
    for (const [key, groupId] of this.groupIds) {
      try {
        // Check if group still has tabs
        const tabs = await chrome.tabs.query({ groupId });
        if (tabs.length === 0) {
          this.groupIds.delete(key);
        }
      } catch {
        this.groupIds.delete(key);
      }
    }
  }
}
