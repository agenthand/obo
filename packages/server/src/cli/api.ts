const DEFAULT_URL = "http://127.0.0.1:3333";
const TIMEOUT = 15_000;

export function getBaseUrl(): string {
  return process.env.OBO_URL || DEFAULT_URL;
}

export function getToken(): string | undefined {
  return process.env.OBO_TOKEN;
}

export async function api(
  path: string,
  options: { method?: string; body?: object; raw?: boolean } = {},
): Promise<unknown> {
  const { method, body, raw } = options;
  const url = `${getBaseUrl()}${path}`;

  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  if (body) {
    headers["Content-Type"] = "application/json";
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);

  try {
    const res = await fetch(url, {
      method: method || (body ? "POST" : "GET"),
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      let msg = `HTTP ${res.status}`;
      try {
        const json = JSON.parse(text);
        if (json.error) msg = json.error;
      } catch {
        if (text) msg = text;
      }
      throw new Error(msg);
    }

    if (raw) {
      return res;
    }

    const contentType = res.headers.get("content-type") || "";
    if (contentType.includes("text/plain")) {
      return await res.text();
    }
    if (contentType.includes("image/")) {
      return Buffer.from(await res.arrayBuffer());
    }
    return await res.json();
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("Request timed out");
    }
    if (
      err instanceof TypeError &&
      (err.message.includes("fetch") || err.message.includes("ECONNREFUSED"))
    ) {
      throw new Error(
        `Cannot connect to OBO server at ${getBaseUrl()}. Is it running?`,
      );
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
