import type { DebuggerManager } from "./debugger-manager";
import type { SnapshotNode, SnapshotResult } from "@obo/shared";

interface AXNode {
  nodeId: string;
  parentId?: string;
  backendDOMNodeId?: number;
  role: { value: string };
  name?: { value: string };
  value?: { value: string };
  description?: { value: string };
  properties?: Array<{
    name: string;
    value: { type: string; value?: boolean | string };
  }>;
  childIds?: string[];
  ignored?: boolean;
}

const INTERACTIVE_ROLES = new Set([
  "button",
  "link",
  "textbox",
  "searchbox",
  "combobox",
  "checkbox",
  "radio",
  "switch",
  "slider",
  "spinbutton",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
  "tab",
  "option",
]);

const SKIP_ROLES = new Set([
  "none",
  "generic",
  "InlineTextBox",
  "LineBreak",
]);

export class SnapshotManager {
  private refCounter = 0;
  // Per-tab ref maps so refs don't collide across tabs
  private tabRefMaps = new Map<number, Map<string, { backendNodeId: number; role: string; name: string }>>();

  constructor(private dbg: DebuggerManager) {}

  async takeSnapshot(
    tabId: number,
    interactiveOnly = false,
  ): Promise<SnapshotResult> {
    const snapshotId = crypto.randomUUID();

    // Reset refs for this tab
    this.refCounter = 0;
    const refMap = new Map<string, { backendNodeId: number; role: string; name: string }>();
    this.tabRefMaps.set(tabId, refMap);

    // Get the accessibility tree
    const result = (await this.dbg.sendCommand(
      tabId,
      "Accessibility.getFullAXTree",
    )) as { nodes: AXNode[] };

    // Get tab info
    const tab = await chrome.tabs.get(tabId);

    // Build tree
    const nodeMap = new Map<string, AXNode>();
    for (const node of result.nodes) {
      nodeMap.set(node.nodeId, node);
    }

    // Find root
    const root = result.nodes[0];
    if (!root) {
      return {
        snapshotId,
        url: tab.url || "",
        title: tab.title || "",
        tree: [],
        text: this.serializeTree(snapshotId, [], tab.url || "", tab.title || ""),
        refs: {},
      };
    }

    // Convert to our format
    const tree = this.buildTree(root, nodeMap, interactiveOnly, refMap);
    const text = this.serializeTree(snapshotId, tree, tab.url || "", tab.title || "");

    return {
      snapshotId,
      url: tab.url || "",
      title: tab.title || "",
      tree,
      text,
      refs: Object.fromEntries(refMap),
    };
  }

  getRefMap(tabId: number): Map<string, { backendNodeId: number; role: string; name: string }> {
    return this.tabRefMaps.get(tabId) ?? new Map();
  }

  private buildTree(
    axNode: AXNode,
    nodeMap: Map<string, AXNode>,
    interactiveOnly: boolean,
    refMap: Map<string, { backendNodeId: number; role: string; name: string }>,
  ): SnapshotNode[] {
    if (axNode.ignored && !axNode.childIds?.length) return [];

    const role = axNode.role.value;

    // Process children first
    const children: SnapshotNode[] = [];
    if (axNode.childIds) {
      for (const childId of axNode.childIds) {
        const child = nodeMap.get(childId);
        if (child) {
          children.push(...this.buildTree(child, nodeMap, interactiveOnly, refMap));
        }
      }
    }

    // Skip roles we don't care about
    if (SKIP_ROLES.has(role)) {
      return children;
    }

    const isInteractive = INTERACTIVE_ROLES.has(role);

    // In interactive-only mode, skip non-interactive leaf nodes
    if (interactiveOnly && !isInteractive && children.length === 0) {
      return [];
    }

    const node: SnapshotNode = { role };

    // Assign ref for interactive elements
    if (isInteractive && axNode.backendDOMNodeId != null) {
      const ref = `@e${++this.refCounter}`;
      node.ref = ref;
      refMap.set(ref, {
        backendNodeId: axNode.backendDOMNodeId,
        role,
        name: axNode.name?.value || "",
      });
    }

    if (axNode.name?.value) node.name = axNode.name.value;
    if (axNode.value?.value) node.value = axNode.value.value;
    if (axNode.description?.value) node.description = axNode.description.value;

    // Extract properties
    if (axNode.properties) {
      for (const prop of axNode.properties) {
        switch (prop.name) {
          case "checked":
            node.checked = prop.value.value as boolean;
            break;
          case "selected":
            node.selected = prop.value.value as boolean;
            break;
          case "expanded":
            node.expanded = prop.value.value as boolean;
            break;
          case "required":
            node.required = prop.value.value as boolean;
            break;
          case "disabled":
            node.disabled = prop.value.value as boolean;
            break;
        }
      }
    }

    if (children.length > 0) node.children = children;

    // Flatten: skip structural nodes with only static text
    if (!isInteractive && !node.name && children.length === 1) {
      return children;
    }

    return [node];
  }

  private serializeTree(
    snapshotId: string,
    nodes: SnapshotNode[],
    url: string,
    title: string,
  ): string {
    const lines: string[] = [];
    lines.push(`snapshotId: ${snapshotId}`);
    lines.push(`url: ${url}`);
    lines.push(`title: ${title}`);
    lines.push("");

    for (const node of nodes) {
      this.serializeNode(node, lines, 0);
    }

    return lines.join("\n");
  }

  private serializeNode(
    node: SnapshotNode,
    lines: string[],
    indent: number,
  ): void {
    const pad = "  ".repeat(indent);
    let line = pad;

    if (node.ref) {
      line += `${node.ref} `;
    }

    line += `[${node.role}]`;

    if (node.name) {
      line += ` "${node.name}"`;
    }
    if (node.value) {
      line += ` value="${node.value}"`;
    }
    if (node.required) line += " required";
    if (node.disabled) line += " disabled";
    if (node.checked !== undefined) {
      line += node.checked ? " checked" : " unchecked";
    }
    if (node.selected) line += " selected";
    if (node.expanded !== undefined) {
      line += node.expanded ? " expanded" : " collapsed";
    }

    lines.push(line);

    if (node.children) {
      for (const child of node.children) {
        this.serializeNode(child, lines, indent + 1);
      }
    }
  }
}
