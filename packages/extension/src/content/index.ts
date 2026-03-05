// Content script: status bar UI only
// All browser interaction is handled via chrome.debugger in the background

const BAR_ID = "obo-status-bar";
const BAR_HEIGHT = 36;

function createStatusBar(): HTMLElement {
  let bar = document.getElementById(BAR_ID);
  if (bar) return bar;

  bar = document.createElement("div");
  bar.id = BAR_ID;

  const shadow = bar.attachShadow({ mode: "closed" });

  const style = document.createElement("style");
  style.textContent = `
    :host {
      all: initial;
      display: block;
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: ${BAR_HEIGHT}px;
      z-index: 2147483647;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      height: ${BAR_HEIGHT}px;
      padding: 0 16px;
      background: #18181b;
      border-bottom: 1px solid #27272a;
      color: #fafafa;
      font-size: 13px;
      user-select: none;
    }
    .left {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #22c55e;
      animation: pulse 2s ease-in-out infinite;
    }
    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.5; }
    }
    .label {
      color: #a1a1aa;
      font-size: 12px;
    }
    .status-text {
      color: #fafafa;
      font-weight: 500;
    }
    .right {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    button {
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 4px 10px;
      border: 1px solid #3f3f46;
      border-radius: 6px;
      background: transparent;
      color: #a1a1aa;
      font-size: 12px;
      cursor: pointer;
      transition: all 0.15s;
    }
    button:hover {
      background: #27272a;
      color: #fafafa;
      border-color: #52525b;
    }
    button.stop {
      border-color: #7f1d1d;
      color: #fca5a5;
    }
    button.stop:hover {
      background: #7f1d1d;
      color: #fef2f2;
    }
  `;

  const wrapper = document.createElement("div");
  wrapper.className = "bar";
  wrapper.innerHTML = `
    <div class="left">
      <div class="dot"></div>
      <span class="status-text">Browser use active</span>
      <span class="label">\u2014 controlled by AI agent</span>
    </div>
    <div class="right">
      <button class="stop" id="obo-stop">Stop</button>
    </div>
  `;

  shadow.appendChild(style);
  shadow.appendChild(wrapper);

  shadow.getElementById("obo-stop")!.addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "obo:detach:self" });
    removeStatusBar();
  });

  document.documentElement.appendChild(bar);
  document.body.style.marginTop = `${BAR_HEIGHT}px`;

  return bar;
}

function removeStatusBar(): void {
  const bar = document.getElementById(BAR_ID);
  if (bar) {
    bar.remove();
    document.body.style.marginTop = "";
  }
}

// Listen for show/hide commands from background
chrome.runtime.onMessage.addListener((message) => {
  if (message.source !== "obo") return;
  if (message.action === "showBar") createStatusBar();
  if (message.action === "hideBar") removeStatusBar();
});
