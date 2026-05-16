import { beforeEach, describe, expect, it, vi } from "vitest";
import { TabManager } from "../src/background/tab-manager";

type MockGroup = {
  id: number;
  title?: string;
  windowId: number;
};

function installChromeMock(options: { groups?: MockGroup[] } = {}) {
  const groups = [...(options.groups ?? [])];
  let nextGroupId = 100;

  const tabs = {
    get: vi.fn(async (tabId: number) => ({
      id: tabId,
      url: "https://example.com",
      title: "Example",
      active: false,
      windowId: 9,
    })),
    query: vi.fn(async ({ groupId }: { groupId?: number } = {}) => {
      if (groupId == null) return [];
      return groups.some((group) => group.id === groupId)
        ? [{ id: 1, groupId, windowId: 9 }]
        : [];
    }),
    create: vi.fn(),
    remove: vi.fn(),
    group: vi.fn(async (payload: { tabIds: number; groupId?: number }) => {
      if (payload.groupId != null) return payload.groupId;
      const groupId = nextGroupId++;
      groups.push({ id: groupId, windowId: 9 });
      return groupId;
    }),
    move: vi.fn(async () => undefined),
    ungroup: vi.fn(async () => undefined),
  };

  const tabGroups = {
    get: vi.fn(async (groupId: number) => {
      const group = groups.find((candidate) => candidate.id === groupId);
      if (!group) throw new Error("Group not found");
      return group;
    }),
    query: vi.fn(async ({ title, windowId }: { title?: string; windowId?: number }) => (
      groups.filter((group) => group.title === title && group.windowId === windowId)
    )),
    update: vi.fn(async (groupId: number, update: { title?: string }) => {
      const group = groups.find((candidate) => candidate.id === groupId);
      if (!group) throw new Error("Group not found");
      Object.assign(group, update);
      return group;
    }),
  };

  vi.stubGlobal("chrome", {
    tabs,
    tabGroups,
  });

  return { tabs, tabGroups, groups };
}

describe("TabManager", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it("creates the default OBO group when no title is provided", async () => {
    const chromeMock = installChromeMock();
    const manager = new TabManager();

    await manager.addToGroup(1);

    expect(chromeMock.tabGroups.query).toHaveBeenCalledWith({
      title: "OBO",
      windowId: 9,
    });
    expect(chromeMock.tabGroups.update).toHaveBeenCalledWith(100, {
      title: "OBO",
      color: "blue",
      collapsed: false,
    });
  });

  it("creates a semantic OBO group title", async () => {
    const chromeMock = installChromeMock();
    const manager = new TabManager();

    await manager.addToGroup(1, "Market Research");

    expect(chromeMock.tabGroups.update).toHaveBeenCalledWith(100, {
      title: "OBO: Market Research",
      color: "blue",
      collapsed: false,
    });
  });

  it("reuses an existing semantic group in the same window", async () => {
    const chromeMock = installChromeMock({
      groups: [{ id: 42, title: "OBO: Market Research", windowId: 9 }],
    });
    const manager = new TabManager();

    await manager.addToGroup(1, "Market Research");

    expect(chromeMock.tabs.group).toHaveBeenCalledWith({ tabIds: 1, groupId: 42 });
    expect(chromeMock.tabGroups.update).not.toHaveBeenCalled();
  });

  it("reuses a cached group without querying again", async () => {
    const chromeMock = installChromeMock();
    const manager = new TabManager();

    await manager.addToGroup(1, "Market Research");
    await manager.addToGroup(2, "Market Research");

    expect(chromeMock.tabGroups.query).toHaveBeenCalledTimes(1);
    expect(chromeMock.tabGroups.get).toHaveBeenCalledWith(100);
    expect(chromeMock.tabs.group).toHaveBeenLastCalledWith({ tabIds: 2, groupId: 100 });
  });

  it("trims whitespace, avoids double prefixing, and truncates long titles", async () => {
    const chromeMock = installChromeMock();
    const manager = new TabManager();
    const longTitle = `  OBO: ${"Very Long ".repeat(12)}  `;

    await manager.addToGroup(1, longTitle);

    const title = chromeMock.tabGroups.update.mock.calls[0][1].title;
    expect(title).toMatch(/^OBO: Very Long/);
    expect(title).toHaveLength(64);
    expect(title).toMatch(/\.\.\.$/);
  });
});
