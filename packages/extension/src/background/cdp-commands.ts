import type { DebuggerManager } from "./debugger-manager";
import type { WaitManager } from "./wait-manager";

export class CdpCommands {
  private waitManager?: WaitManager;
  private selectAllModifierPromise?: Promise<number>;

  constructor(private dbg: DebuggerManager) {}

  setWaitManager(waitManager: WaitManager): void {
    this.waitManager = waitManager;
  }

  async screenshot(
    tabId: number,
    format: "png" | "jpeg" = "png",
    quality?: number,
  ): Promise<string> {
    const result = (await this.dbg.sendCommand(tabId, "Page.captureScreenshot", {
      format,
      quality: format === "jpeg" ? (quality ?? 80) : undefined,
    })) as { data: string };
    return result.data;
  }

  async navigate(tabId: number, url: string): Promise<void> {
    // Mark navigation intent before sending command to avoid event-order race.
    this.waitManager?.prepareForNavigation(tabId);

    const result = (await this.dbg.sendCommand(tabId, "Page.navigate", { url })) as {
      errorText?: string;
    };

    if (result?.errorText) {
      this.waitManager?.cancelPreparedNavigation(tabId);
      throw new Error(`Navigation failed: ${result.errorText}`);
    }

    // Always wait for navigation to complete
    if (this.waitManager) {
      await this.waitManager.waitForPageLoad(tabId);
    }
  }

  async clickCoordinates(tabId: number, x: number, y: number): Promise<void> {
    // mousePressed + mouseReleased = click
    await this.dbg.sendCommand(tabId, "Input.dispatchMouseEvent", {
      type: "mousePressed",
      x,
      y,
      button: "left",
      clickCount: 1,
    });
    await this.dbg.sendCommand(tabId, "Input.dispatchMouseEvent", {
      type: "mouseReleased",
      x,
      y,
      button: "left",
      clickCount: 1,
    });

    // Wait for navigation or stabilization
    if (this.waitManager) {
      await this.waitManager.waitForNavigationOrStabilization(tabId);
    }
  }

  async typeText(tabId: number, text: string): Promise<void> {
    for (const char of text) {
      await this.dbg.sendCommand(tabId, "Input.dispatchKeyEvent", {
        type: "keyDown",
        text: char,
      });
      await this.dbg.sendCommand(tabId, "Input.dispatchKeyEvent", {
        type: "keyUp",
      });
    }

    // Wait for navigation or stabilization
    if (this.waitManager) {
      await this.waitManager.waitForNavigationOrStabilization(tabId);
    }
  }

  async pressEnter(tabId: number): Promise<void> {
    await this.dbg.sendCommand(tabId, "Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "Enter",
      code: "Enter",
      windowsVirtualKeyCode: 13,
      nativeVirtualKeyCode: 13,
    });
    await this.dbg.sendCommand(tabId, "Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "Enter",
      code: "Enter",
      windowsVirtualKeyCode: 13,
      nativeVirtualKeyCode: 13,
    });
  }

  async scroll(
    tabId: number,
    deltaX: number,
    deltaY: number,
    x?: number,
    y?: number,
  ): Promise<void> {
    await this.dbg.sendCommand(tabId, "Input.dispatchMouseEvent", {
      type: "mouseWheel",
      x: x ?? 400,
      y: y ?? 400,
      deltaX,
      deltaY,
    });
  }

  async evaluate(tabId: number, expression: string): Promise<unknown> {
    const result = (await this.dbg.sendCommand(tabId, "Runtime.evaluate", {
      expression,
      returnByValue: true,
    })) as {
      result: { value?: unknown; description?: string; type: string };
      exceptionDetails?: {
        text?: string;
        exception?: { description?: string; value?: unknown };
      };
    };

    if (result.exceptionDetails) {
      const details = result.exceptionDetails;
      const message =
        details.exception?.description ||
        details.text ||
        JSON.stringify(details);
      throw new Error(`JS error: ${message}`);
    }

    const value = result.result.value ?? result.result.description;

    // Sanitize result to ensure it's JSON-serializable
    try {
      JSON.stringify(value);
      return value;
    } catch {
      // If value is not serializable, return a safe representation
      return {
        type: result.result.type,
        description: result.result.description || String(value),
        serializable: false,
      };
    }
  }

  async extract(tabId: number, format: "json" | "md" = "json"): Promise<unknown> {
    const expression = `(() => {
      const normalize = (s) => (s || "").replace(/\\s+/g, " ").trim();
      const isVisible = (el) => {
        const style = window.getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      };
      const textOf = (el) => normalize(el.innerText || el.textContent || "");

      const main = document.querySelector("main, article, [role='main']") || document.body;
      const title = document.title || "";
      const url = location.href;
      const mainText = normalize(main ? (main.innerText || main.textContent || "") : "");

      const headings = Array.from(document.querySelectorAll("h1,h2,h3"))
        .map((el) => ({ level: Number(el.tagName.slice(1)), text: textOf(el) }))
        .filter((h) => h.text)
        .slice(0, 100);

      const links = Array.from(document.querySelectorAll("a[href]"))
        .filter((el) => isVisible(el))
        .map((el) => ({ text: textOf(el), href: el.href }))
        .filter((link) => !!link.href)
        .slice(0, 200);

      const buttons = Array.from(
        document.querySelectorAll("button, [role='button'], input[type='button'], input[type='submit']")
      )
        .filter((el) => isVisible(el))
        .map((el) => ({
          text: textOf(el),
          type: el.tagName.toLowerCase() === "input" ? (el.getAttribute("type") || "input") : "button",
          disabled: !!el.disabled || el.getAttribute("aria-disabled") === "true",
        }))
        .slice(0, 100);

      const inputs = Array.from(document.querySelectorAll("input, textarea, select"))
        .filter((el) => isVisible(el))
        .map((el) => ({
          tag: el.tagName.toLowerCase(),
          type: el.getAttribute("type") || (el.tagName.toLowerCase() === "textarea" ? "textarea" : el.tagName.toLowerCase()),
          name: el.getAttribute("name") || "",
          id: el.id || "",
          placeholder: el.getAttribute("placeholder") || "",
          required: !!el.required || el.getAttribute("aria-required") === "true",
          disabled: !!el.disabled || el.getAttribute("aria-disabled") === "true",
        }))
        .slice(0, 150);

      const forms = Array.from(document.querySelectorAll("form"))
        .filter((el) => isVisible(el))
        .map((el, index) => ({
          index,
          id: el.id || "",
          action: el.getAttribute("action") || "",
          method: (el.getAttribute("method") || "get").toLowerCase(),
          inputCount: el.querySelectorAll("input,textarea,select").length,
          buttonCount: el.querySelectorAll("button,input[type='submit']").length,
        }))
        .slice(0, 50);

      return { title, url, mainText, headings, links, buttons, inputs, forms };
    })()`;

    const extracted = await this.evaluate(tabId, expression) as ExtractPayload;
    if (format === "md") {
      return this.buildMarkdownFromExtract(extracted);
    }
    return extracted;
  }

  async resolveNodeCoordinates(
    tabId: number,
    backendNodeId: number,
  ): Promise<{ x: number; y: number }> {
    const box = (await this.dbg.sendCommand(tabId, "DOM.getBoxModel", {
      backendNodeId,
    })) as {
      model: { content: number[] };
    };

    // content quad: [x1,y1, x2,y2, x3,y3, x4,y4]
    const q = box.model.content;
    const cx = (q[0] + q[2] + q[4] + q[6]) / 4;
    const cy = (q[1] + q[3] + q[5] + q[7]) / 4;
    return { x: cx, y: cy };
  }

  async focusNode(tabId: number, backendNodeId: number): Promise<void> {
    // Resolve to DOM nodeId first
    const resolved = (await this.dbg.sendCommand(tabId, "DOM.resolveNode", {
      backendNodeId,
    })) as { object: { objectId: string } };

    await this.dbg.sendCommand(tabId, "Runtime.callFunctionOn", {
      objectId: resolved.object.objectId,
      functionDeclaration: "function() { this.focus(); }",
    });

    // Release the object
    await this.dbg.sendCommand(tabId, "Runtime.releaseObject", {
      objectId: resolved.object.objectId,
    });
  }

  async setFileInputFiles(
    tabId: number,
    files: string[],
    backendNodeId?: number,
  ): Promise<void> {
    if (backendNodeId) {
      await this.dbg.sendCommand(tabId, "DOM.setFileInputFiles", {
        files,
        backendNodeId,
      });
    } else {
      // Find the first <input type="file"> on the page
      const result = (await this.dbg.sendCommand(tabId, "Runtime.evaluate", {
        expression: `document.querySelector('input[type="file"]')`,
        returnByValue: false,
      })) as {
        result: { objectId?: string; subtype?: string; type: string };
      };

      if (!result.result.objectId || result.result.subtype === "null") {
        throw new Error("No <input type=\"file\"> found on the page");
      }

      await this.dbg.sendCommand(tabId, "DOM.setFileInputFiles", {
        files,
        objectId: result.result.objectId,
      });

      await this.dbg.sendCommand(tabId, "Runtime.releaseObject", {
        objectId: result.result.objectId,
      });
    }
  }

  async clearAndType(
    tabId: number,
    backendNodeId: number,
    text: string,
  ): Promise<void> {
    // Focus the element
    await this.focusNode(tabId, backendNodeId);

    const selectAllModifier = await this.getSelectAllModifier();

    // Select all existing text
    await this.dbg.sendCommand(tabId, "Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "a",
      code: "KeyA",
      modifiers: selectAllModifier,
    });
    await this.dbg.sendCommand(tabId, "Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "a",
      code: "KeyA",
      modifiers: selectAllModifier,
    });

    // Delete selected text
    await this.dbg.sendCommand(tabId, "Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "Backspace",
      code: "Backspace",
      windowsVirtualKeyCode: 8,
    });
    await this.dbg.sendCommand(tabId, "Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "Backspace",
      code: "Backspace",
    });

    // Type new text using insertText for reliability
    await this.dbg.sendCommand(tabId, "Input.insertText", { text });

    // Wait for navigation or stabilization
    if (this.waitManager) {
      await this.waitManager.waitForNavigationOrStabilization(tabId);
    }
  }

  private async getSelectAllModifier(): Promise<number> {
    if (!this.selectAllModifierPromise) {
      this.selectAllModifierPromise = chrome.runtime
        .getPlatformInfo()
        .then(({ os }) => (os === "mac" ? 4 : 2));
    }
    return this.selectAllModifierPromise;
  }

  private buildMarkdownFromExtract(extracted: ExtractPayload): string {
    const lines: string[] = [];
    lines.push(`# ${extracted.title || "Untitled"}`);
    lines.push("");
    lines.push(`- URL: ${extracted.url || ""}`);
    lines.push("");

    if (extracted.headings?.length) {
      lines.push("## Headings");
      lines.push("");
      for (const heading of extracted.headings.slice(0, 50)) {
        lines.push(`- H${heading.level}: ${heading.text}`);
      }
      lines.push("");
    }

    if (extracted.mainText) {
      lines.push("## Main Content");
      lines.push("");
      lines.push(extracted.mainText.slice(0, 8000));
      lines.push("");
    }

    if (extracted.links?.length) {
      lines.push("## Links");
      lines.push("");
      for (const link of extracted.links.slice(0, 100)) {
        const label = link.text || link.href;
        lines.push(`- [${label}](${link.href})`);
      }
      lines.push("");
    }

    return lines.join("\n").trim();
  }
}

type ExtractPayload = {
  title?: string;
  url?: string;
  mainText?: string;
  headings?: Array<{ level: number; text: string }>;
  links?: Array<{ text: string; href: string }>;
  buttons?: Array<{ text: string; type: string; disabled: boolean }>;
  inputs?: Array<{
    tag: string;
    type: string;
    name: string;
    id: string;
    placeholder: string;
    required: boolean;
    disabled: boolean;
  }>;
  forms?: Array<{
    index: number;
    id: string;
    action: string;
    method: string;
    inputCount: number;
    buttonCount: number;
  }>;
};
