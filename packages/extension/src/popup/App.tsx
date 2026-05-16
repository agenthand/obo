import React, { useEffect, useState } from "react";
import type { SessionInfo } from "@obo/shared";

interface ConnectionStatus {
  host: string;
  port: number;
  enabled: boolean;
  wsUrl: string;
  reconnectIntervalMs: number;
}

interface Status {
  connected: boolean;
  sessions: SessionInfo[];
  connection: ConnectionStatus;
}

interface ErrorResponse {
  error: string;
}

const DEFAULT_STATUS: Status = {
  connected: false,
  sessions: [],
  connection: {
    host: "127.0.0.1",
    port: 3333,
    enabled: true,
    wsUrl: "ws://127.0.0.1:3333/ws",
    reconnectIntervalMs: 3000,
  },
};

const START_COMMAND = "npx @agenthand/obo";

function isErrorResponse(value: unknown): value is ErrorResponse {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.error === "string";
}

function sendRuntimeMessage<T>(message: object): Promise<T> {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response: unknown) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      if (response == null) {
        reject(new Error("No response from extension background"));
        return;
      }
      if (isErrorResponse(response)) {
        reject(new Error(response.error));
        return;
      }
      resolve(response as T);
    });
  });
}

function CopyButton() {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(START_COMMAND);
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
  const [status, setStatus] = useState<Status>(DEFAULT_STATUS);
  const [host, setHost] = useState(DEFAULT_STATUS.connection.host);
  const [port, setPort] = useState(String(DEFAULT_STATUS.connection.port));
  const [dirtyConfig, setDirtyConfig] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const refresh = async () => {
      try {
        const res = await sendRuntimeMessage<Status>({ type: "obo:getStatus" });
        setStatus(res);
        if (!dirtyConfig) {
          setHost(res.connection.host);
          setPort(String(res.connection.port));
        }
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    };
    void refresh();
    const interval = setInterval(() => {
      void refresh();
    }, 2000);
    return () => clearInterval(interval);
  }, [dirtyConfig]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2500);
    return () => clearTimeout(timer);
  }, [notice]);

  const saveConnectionSettings = async () => {
    const trimmedHost = host.trim();
    const parsedPort = Number(port);
    if (!trimmedHost) {
      setError("Host cannot be empty");
      return;
    }
    if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
      setError("Port must be an integer between 1 and 65535");
      return;
    }
    setBusy(true);
    try {
      const nextStatus = await sendRuntimeMessage<Status>({
        type: "obo:updateConnectionConfig",
        host: trimmedHost,
        port: parsedPort,
      });
      setStatus(nextStatus);
      setHost(nextStatus.connection.host);
      setPort(String(nextStatus.connection.port));
      setDirtyConfig(false);
      setError(null);
      setNotice("Connection settings saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const toggleEnabled = async () => {
    setBusy(true);
    try {
      const nextStatus = await sendRuntimeMessage<Status>({
        type: "obo:setEnabled",
        enabled: !status.connection.enabled,
      });
      setStatus(nextStatus);
      setError(null);
      setNotice(nextStatus.connection.enabled ? "OBO resumed" : "OBO paused");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const reconnectNow = async () => {
    setBusy(true);
    try {
      const nextStatus = await sendRuntimeMessage<Status>({ type: "obo:reconnect" });
      setStatus(nextStatus);
      setError(null);
      setNotice("Reconnect triggered");
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const sessionCount = status.sessions.length;
  const statusColor = !status.connection.enabled
    ? "#9aa0a6"
    : status.connected
      ? "#34a853"
      : "#ea4335";
  const statusText = !status.connection.enabled
    ? "Paused"
    : status.connected
      ? "Connected"
      : "Disconnected";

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
              background: statusColor,
            }}
          />
          <span style={{ fontSize: 11, color: "#5f6368" }}>
            {statusText}
          </span>
        </div>
      </div>

      {/* Body */}
      {!status.connection.enabled ? (
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 500, color: "#5f6368", marginBottom: 4 }}>
            OBO is paused
          </div>
          <div style={{ fontSize: 12, color: "#5f6368" }}>
            Resume to allow this extension to connect to the local OBO server.
          </div>
        </div>
      ) : !status.connected ? (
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
              {START_COMMAND}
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

      <div style={{ marginTop: 12, borderTop: "1px solid #e8eaed", paddingTop: 12 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            marginBottom: 8,
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 600, color: "#202124" }}>
            Connection
          </div>
          <button
            onClick={() => setShowAdvanced((value) => !value)}
            disabled={busy}
            style={{
              padding: "5px 9px",
              borderRadius: 6,
              border: "1px solid #dadce0",
              background: "#fff",
              color: "#5f6368",
              fontSize: 12,
              cursor: busy ? "default" : "pointer",
              opacity: busy ? 0.6 : 1,
            }}
          >
            {showAdvanced ? "Hide" : "Advanced"}
          </button>
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: showAdvanced ? 10 : 0 }}>
          <button
            onClick={toggleEnabled}
            disabled={busy}
            style={{
              padding: "6px 10px",
              borderRadius: 6,
              border: "1px solid #dadce0",
              background: "#fff",
              color: "#202124",
              fontSize: 12,
              cursor: busy ? "default" : "pointer",
              opacity: busy ? 0.6 : 1,
            }}
          >
            {status.connection.enabled ? "Pause" : "Resume"}
          </button>
          <button
            onClick={reconnectNow}
            disabled={busy || !status.connection.enabled}
            style={{
              padding: "6px 10px",
              borderRadius: 6,
              border: "1px solid #dadce0",
              background: "#fff",
              color: "#202124",
              fontSize: 12,
              cursor: busy || !status.connection.enabled ? "default" : "pointer",
              opacity: busy || !status.connection.enabled ? 0.6 : 1,
            }}
          >
            Reconnect
          </button>
        </div>

        {showAdvanced ? (
          <>
            <div style={{ fontSize: 11, color: "#5f6368", lineHeight: 1.5, marginBottom: 8 }}>
              Most users do not need to change this. Use it only when this browser cannot reach the default local server.
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 88px", gap: 8, marginBottom: 8 }}>
              <input
                value={host}
                onChange={(e) => {
                  setHost(e.target.value);
                  setDirtyConfig(true);
                }}
                placeholder="Host"
                disabled={busy}
                style={{
                  width: "100%",
                  border: "1px solid #dadce0",
                  borderRadius: 6,
                  padding: "6px 8px",
                  fontSize: 12,
                }}
              />
              <input
                value={port}
                onChange={(e) => {
                  setPort(e.target.value);
                  setDirtyConfig(true);
                }}
                placeholder="Port"
                disabled={busy}
                style={{
                  width: "100%",
                  border: "1px solid #dadce0",
                  borderRadius: 6,
                  padding: "6px 8px",
                  fontSize: 12,
                }}
              />
            </div>
            <button
              onClick={saveConnectionSettings}
              disabled={busy || !dirtyConfig}
              style={{
                padding: "6px 10px",
                borderRadius: 6,
                border: "1px solid #1a73e8",
                background: "#1a73e8",
                color: "#fff",
                fontSize: 12,
                cursor: busy || !dirtyConfig ? "default" : "pointer",
                opacity: busy || !dirtyConfig ? 0.6 : 1,
                marginBottom: 8,
              }}
            >
              Save
            </button>

            <div style={{ fontSize: 11, color: "#5f6368", lineHeight: 1.5 }}>
              <div>Endpoint: <code>{status.connection.wsUrl}</code></div>
              <div>Retry interval: {Math.round(status.connection.reconnectIntervalMs / 1000)}s</div>
            </div>
          </>
        ) : null}

        {notice ? (
          <div style={{ marginTop: 8, fontSize: 11, color: "#1a73e8" }}>
            {notice}
          </div>
        ) : null}
        {error ? (
          <div style={{ marginTop: 8, fontSize: 11, color: "#d93025" }}>
            {error}
          </div>
        ) : null}
      </div>
    </div>
  );
}
