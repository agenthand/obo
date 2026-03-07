import type { DebuggerManager } from "./debugger-manager";

interface NavigationState {
  isNavigating: boolean;
  navigationStartTime: number | null;
  loadComplete: boolean;
  pendingRequests: Set<string>;
  networkEnabled: boolean;
  networkRequestsSeen: number;
}

export interface WaitResult {
  navigated: boolean;
  timedOut: boolean;
}

export interface PageLoadWaitResult {
  timedOut: boolean;
  fallbackUsed: boolean;
}

export interface NetworkIdleWaitResult {
  timedOut: boolean;
  observedRequests: number;
  pendingRequests: number;
}

export class WaitManager {
  private navigationStates = new Map<number, NavigationState>();
  private eventListeners = new Map<number, Set<(method: string, params: unknown) => void>>();

  constructor(private dbg: DebuggerManager) {
    // Listen for debugger events
    chrome.debugger.onEvent.addListener((source, method, params) => {
      if (source.tabId == null) return;
      const listeners = this.eventListeners.get(source.tabId);
      if (listeners) {
        listeners.forEach((listener) => listener(method, params));
      }
    });
  }

  async setupListeners(tabId: number): Promise<void> {
    if (!this.dbg.isAttached(tabId)) {
      throw new Error(`Tab ${tabId} is not attached`);
    }

    // Initialize navigation state
    this.navigationStates.set(tabId, {
      isNavigating: false,
      navigationStartTime: null,
      loadComplete: true,
      pendingRequests: new Set(),
      networkEnabled: false,
      networkRequestsSeen: 0,
    });

    // Set up event listeners
    const listeners = new Set<(method: string, params: unknown) => void>();
    this.eventListeners.set(tabId, listeners);

    const listener = (method: string, params: unknown) => {
      const state = this.navigationStates.get(tabId);
      if (!state) return;

      if (method === "Page.frameNavigated") {
        const frameParams = params as { frame: { id: string; parentId?: string } };
        // Only track main frame navigation
        if (!frameParams.frame.parentId) {
          state.isNavigating = true;
          state.navigationStartTime = Date.now();
          state.loadComplete = false;
          console.log(`[WaitManager] Navigation started on tab ${tabId}`);
        }
      } else if (method === "Page.loadEventFired") {
        state.loadComplete = true;
        console.log(`[WaitManager] Page load complete on tab ${tabId}`);
      } else if (method === "Network.requestWillBeSent") {
        if (state.networkEnabled) {
          const reqParams = params as { requestId: string };
          state.pendingRequests.add(reqParams.requestId);
          state.networkRequestsSeen += 1;
        }
      } else if (method === "Network.loadingFinished" || method === "Network.loadingFailed") {
        if (state.networkEnabled) {
          const reqParams = params as { requestId: string };
          state.pendingRequests.delete(reqParams.requestId);
        }
      }
    };

    listeners.add(listener);
  }

  /**
   * Mark that a navigation is about to happen.
   * This prevents waitForPageLoad() from returning early before CDP events arrive.
   */
  prepareForNavigation(tabId: number): void {
    const state = this.navigationStates.get(tabId);
    if (!state) {
      throw new Error(`Tab ${tabId} not initialized`);
    }

    state.isNavigating = true;
    state.navigationStartTime = Date.now();
    state.loadComplete = false;
  }

  cancelPreparedNavigation(tabId: number): void {
    const state = this.navigationStates.get(tabId);
    if (!state) return;

    state.isNavigating = false;
    state.navigationStartTime = null;
    state.loadComplete = true;
  }

  async waitForNavigationOrStabilization(
    tabId: number,
    detectionWindow = 100,
    navigationTimeout = 10000,
    stabilizationDelay = 200,
  ): Promise<WaitResult> {
    const state = this.navigationStates.get(tabId);
    if (!state) {
      console.warn(`[WaitManager] No state for tab ${tabId}, setting up listeners`);
      await this.setupListeners(tabId);
      return this.waitForNavigationOrStabilization(
        tabId,
        detectionWindow,
        navigationTimeout,
        stabilizationDelay,
      );
    }

    // Reset navigation state
    state.isNavigating = false;
    state.navigationStartTime = null;
    state.loadComplete = true;

    // Wait for detection window to see if navigation starts
    await new Promise((resolve) => setTimeout(resolve, detectionWindow));

    if (state.isNavigating) {
      // Navigation detected, wait for it to complete
      console.log(`[WaitManager] Navigation detected, waiting for completion...`);
      const waitResult = await this.waitForPageLoad(tabId, navigationTimeout);
      return { navigated: true, timedOut: waitResult.timedOut };
    } else {
      // No navigation, wait for DOM stabilization
      console.log(`[WaitManager] No navigation detected, waiting for stabilization...`);
      await new Promise((resolve) => setTimeout(resolve, stabilizationDelay));
      return { navigated: false, timedOut: false };
    }
  }

  async waitForPageLoad(tabId: number, timeout = 10000): Promise<PageLoadWaitResult> {
    const state = this.navigationStates.get(tabId);
    if (!state) {
      throw new Error(`Tab ${tabId} not initialized`);
    }

    // If already loaded, return immediately
    if (state.loadComplete && !state.isNavigating) {
      console.log(`[WaitManager] Page already loaded on tab ${tabId}`);
      return { timedOut: false, fallbackUsed: false };
    }

    // Wait for load event or timeout
    const startTime = Date.now();
    while (Date.now() - startTime < timeout) {
      if (state.loadComplete) {
        state.isNavigating = false;
        state.navigationStartTime = null;
        console.log(`[WaitManager] Page load completed on tab ${tabId}`);
        return { timedOut: false, fallbackUsed: false };
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    // Fallback to chrome.tabs.onUpdated
    console.log(`[WaitManager] CDP load event timeout, falling back to chrome.tabs.onUpdated`);
    const timedOut = await this.waitForTabLoadFallback(tabId, timeout);
    return { timedOut, fallbackUsed: true };
  }

  private waitForTabLoadFallback(tabId: number, timeout: number): Promise<boolean> {
    return new Promise((resolve) => {
      const timeoutId = setTimeout(() => {
        chrome.tabs.onUpdated.removeListener(listener);
        console.log(`[WaitManager] Fallback timeout on tab ${tabId}`);
        resolve(true);
      }, timeout);

      const listener = (
        updatedTabId: number,
        changeInfo: chrome.tabs.TabChangeInfo,
      ) => {
        if (updatedTabId === tabId && changeInfo.status === "complete") {
          chrome.tabs.onUpdated.removeListener(listener);
          clearTimeout(timeoutId);
          console.log(`[WaitManager] Fallback detected load complete on tab ${tabId}`);
          setTimeout(() => resolve(false), 300);
        }
      };
      chrome.tabs.onUpdated.addListener(listener);
    });
  }

  async waitForNetworkIdle(
    tabId: number,
    timeout = 10000,
    idleTime = 500,
  ): Promise<NetworkIdleWaitResult> {
    const state = this.navigationStates.get(tabId);
    if (!state) {
      throw new Error(`Tab ${tabId} not initialized`);
    }

    // Enable Network domain if not already enabled
    if (!state.networkEnabled) {
      await this.enableNetworkDomain(tabId);
      state.networkEnabled = true;
    }

    const startTime = Date.now();
    let lastActivityTime = Date.now();
    const startSeen = state.networkRequestsSeen;

    while (Date.now() - startTime < timeout) {
      if (state.pendingRequests.size > 0) {
        lastActivityTime = Date.now();
      } else if (Date.now() - lastActivityTime >= idleTime) {
        console.log(`[WaitManager] Network idle on tab ${tabId}`);
        return {
          timedOut: false,
          observedRequests: state.networkRequestsSeen - startSeen,
          pendingRequests: state.pendingRequests.size,
        };
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }

    console.log(`[WaitManager] Network idle timeout on tab ${tabId}`);
    return {
      timedOut: true,
      observedRequests: state.networkRequestsSeen - startSeen,
      pendingRequests: state.pendingRequests.size,
    };
  }

  private async enableNetworkDomain(tabId: number): Promise<void> {
    try {
      await this.dbg.sendCommand(tabId, "Network.enable");
      console.log(`[WaitManager] Network domain enabled on tab ${tabId}`);
    } catch (error) {
      console.error(`[WaitManager] Failed to enable Network domain:`, error);
      throw error;
    }
  }

  cleanup(tabId: number): void {
    this.navigationStates.delete(tabId);
    this.eventListeners.delete(tabId);
    console.log(`[WaitManager] Cleaned up tab ${tabId}`);
  }
}
