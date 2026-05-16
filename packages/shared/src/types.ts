export interface SessionInfo {
  tabId: number;
  url: string;
  title: string;
  attached: boolean;
}

export interface TabInfo {
  id: number;
  url: string;
  title: string;
  active: boolean;
  windowId: number;
}

export interface SnapshotNode {
  role: string;
  name?: string;
  ref?: string;
  value?: string;
  description?: string;
  checked?: boolean | "mixed";
  selected?: boolean;
  expanded?: boolean;
  required?: boolean;
  disabled?: boolean;
  children?: SnapshotNode[];
}

export interface SnapshotResult {
  snapshotId: string;
  url: string;
  title: string;
  tree: SnapshotNode[];
  text: string;
  refs: Record<string, { backendNodeId: number; role: string; name: string }>;
}

export interface StatusResponse {
  connected: boolean;
  extensionVersion?: string;
  sessions: SessionInfo[];
}

export interface ErrorResponse {
  error: string;
  code?: ErrorCode;
}

export type ErrorCode =
  | "EXTENSION_NOT_CONNECTED"
  | "TAB_ID_REQUIRED"
  | "URL_REQUIRED"
  | "TEXT_REQUIRED"
  | "EXPRESSION_REQUIRED"
  | "FILES_REQUIRED"
  | "TARGET_REQUIRED"
  | "REQUEST_TIMEOUT"
  | "INTERNAL_ERROR";

export interface ClickRequest {
  ref?: string;
  x?: number;
  y?: number;
}

export interface TypeRequest {
  ref?: string;
  text: string;
  submit?: boolean;
}

export interface ScrollRequest {
  deltaX?: number;
  deltaY?: number;
  ref?: string;
}

export interface NavigateRequest {
  url: string;
}

export interface EvaluateRequest {
  expression: string;
}

export interface TabActivateRequest {
  tabId: number;
  groupTitle?: string;
}
