import React, { useEffect, useState } from "react";
import type { SessionInfo } from "@obo/shared";

interface Status {
  connected: boolean;
  sessions: SessionInfo[];
}

function CopyButton() {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText("npx obo");
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={handleCopy}
      style={{
        padding: "4px 12px",
        fontSize: 12,
        fontWeight: 500,
        color: copied ? "#1a73e8" : "#5f6368",
        background: copied ? "#e8f0fe" : "#ffffff",
        border: "1px solid #dadce0",
        borderRadius: 4,
        cursor: "pointer",
        whiteSpace: "nowrap",
        transition: "background 0.15s, color 0.15s",
      }}
    >
      {copied ? "Copied!" : "Copy"}
    </button>
  );
}

// Inline SVG logo — browser window + cursor, matches the icon style
function Logo() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="2" width="44" height="44" rx="8" fill="#1a73e8" />
      <rect x="8" y="12" width="28" height="22" rx="3" stroke="#fff" strokeWidth="2.5" fill="none" />
      <line x1="8" y1="17" x2="36" y2="17" stroke="#fff" strokeWidth="2" />
      <circle cx="12" cy="14.5" r="1.2" fill="rgba(255,255,255,0.7)" />
      <circle cx="15.5" cy="14.5" r="1.2" fill="rgba(255,255,255,0.7)" />
      <circle cx="19" cy="14.5" r="1.2" fill="rgba(255,255,255,0.7)" />
      <path d="M28 22 L28 38 L33 33 L37 40 L40 38.5 L36 31.5 L42 30 Z" fill="#fff" stroke="#0d47a1" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

export function App() {
  const [status, setStatus] = useState<Status>({
    connected: false,
    sessions: [],
  });

  useEffect(() => {
    const refresh = () => {
      chrome.runtime.sendMessage({ type: "obo:getStatus" }, (res) => {
        if (res) setStatus(res);
      });
    };
    refresh();
    const interval = setInterval(refresh, 2000);
    return () => clearInterval(interval);
  }, []);

  const sessionCount = status.sessions.length;

  return (
    <div style={{ padding: 16 }}>
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          paddingBottom: 12,
          borderBottom: "1px solid #e8eaed",
          marginBottom: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Logo />
          <span style={{ fontSize: 13, fontWeight: 600, color: "#202124" }}>
            Open Browser Operator
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <div
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: status.connected ? "#34a853" : "#ea4335",
            }}
          />
          <span style={{ fontSize: 11, color: "#5f6368" }}>
            {status.connected ? "Connected" : "Disconnected"}
          </span>
        </div>
      </div>

      {/* Body */}
      {!status.connected ? (
        <div>
          <div style={{ fontSize: 13, fontWeight: 500, color: "#202124", marginBottom: 4 }}>
            Server not running
          </div>
          <div style={{ fontSize: 12, color: "#5f6368", marginBottom: 10 }}>
            Start the OBO server to connect:
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              background: "#f0f4ff",
              border: "1px solid #c2d2f0",
              borderRadius: 6,
              padding: "6px 8px 6px 12px",
            }}
          >
            <code
              style={{
                flex: 1,
                fontSize: 12,
                fontFamily: "'SF Mono', 'Cascadia Code', 'Fira Code', monospace",
                color: "#1a3a5c",
              }}
            >
              npx obo
            </code>
            <CopyButton />
          </div>
        </div>
      ) : sessionCount === 0 ? (
        <div>
          <div style={{ fontSize: 13, fontWeight: 500, color: "#1a73e8", marginBottom: 4 }}>
            Ready
          </div>
          <div style={{ fontSize: 12, color: "#5f6368" }}>
            AI agents can now control your browser.
          </div>
        </div>
      ) : (
        <div>
          <div style={{ fontSize: 12, color: "#5f6368", marginBottom: 8 }}>
            Controlling {sessionCount} tab{sessionCount > 1 ? "s" : ""}
          </div>
          {status.sessions.map((s) => (
            <div
              key={s.tabId}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "6px 0",
                borderTop: "1px solid #e8eaed",
                fontSize: 12,
              }}
            >
              <div
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  background: "#1a73e8",
                  flexShrink: 0,
                }}
              />
              <span
                style={{
                  color: "#202124",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  flex: 1,
                }}
              >
                {s.title || s.url || `Tab ${s.tabId}`}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
