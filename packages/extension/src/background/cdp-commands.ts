import type { DebuggerManager } from "./debugger-manager";
import type { WaitManager } from "./wait-manager";

export class CdpCommands {
  private waitManager?: WaitManager;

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
    await this.dbg.sendCommand(tabId, "Page.navigate", { url });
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

    // Select all existing text
    await this.dbg.sendCommand(tabId, "Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "a",
      code: "KeyA",
      modifiers: 2, // Ctrl/Cmd
    });
    await this.dbg.sendCommand(tabId, "Input.dispatchKeyEvent", {
      type: "keyUp",
      key: "a",
      code: "KeyA",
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
}
