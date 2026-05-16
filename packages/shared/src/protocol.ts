// WebSocket message protocol between extension and server

import type { SessionInfo } from "./types.js";

export interface WsMessage {
  id: string;
  type: string;
}

// --- Extension → Server ---

export interface HelloMessage extends WsMessage {
  type: "hello";
  extensionVersion: string;
}

export interface SessionUpdateMessage extends WsMessage {
  type: "session:update";
  sessions: SessionInfo[];
}

export interface CommandResponseMessage extends WsMessage {
  type: "command:response";
  requestId: string;
  result?: unknown;
  error?: string;
}

export interface PongMessage extends WsMessage {
  type: "pong";
}

// --- Server → Extension ---

export interface CommandRequestMessage extends WsMessage {
  type: "command:request";
  requestId: string;
  command: ExtensionCommand;
}

export interface PingMessage extends WsMessage {
  type: "ping";
}

// --- Extension Commands ---

export type ExtensionCommand =
  | { action: "tabs:list" }
  | { action: "tab:new"; url?: string; groupTitle?: string }
  | { action: "tab:close"; tabId: number }
  | { action: "tab:activate"; tabId: number; groupTitle?: string }
  | { action: "debugger:attach"; tabId: number; groupTitle?: string }
  | { action: "debugger:detach"; tabId: number }
  | { action: "screenshot"; tabId: number; format?: "png" | "jpeg"; quality?: number }
  | { action: "snapshot"; tabId: number; interactiveOnly?: boolean }
  | { action: "navigate"; tabId: number; url: string }
  | { action: "click"; tabId: number; ref?: string; x?: number; y?: number }
  | { action: "type"; tabId: number; ref?: string; text: string; submit?: boolean }
  | { action: "scroll"; tabId: number; deltaX?: number; deltaY?: number; ref?: string }
  | { action: "evaluate"; tabId: number; expression: string }
  | { action: "extract"; tabId: number; format?: "json" | "md" }
  | { action: "upload"; tabId: number; files: string[]; ref?: string }
  | { action: "wait:load"; tabId: number; timeout?: number }
  | { action: "wait:idle"; tabId: number; timeout?: number; idleTime?: number };

// Union of all messages
export type ExtensionToServerMessage =
  | HelloMessage
  | SessionUpdateMessage
  | CommandResponseMessage
  | PongMessage;

export type ServerToExtensionMessage =
  | CommandRequestMessage
  | PingMessage;
