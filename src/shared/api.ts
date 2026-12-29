import type { AccountUser, Note, QuotaSnapshot } from "./types";

async function parse(response: Response) {
  const type = response.headers.get("content-type") || "";
  if (type.includes("application/json")) {
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Request failed");
    return data;
  }
  if (!response.ok) throw new Error("Request failed");
  return response;
}

export type SessionPayload = {
  quota: QuotaSnapshot;
  billingMode: string;
  user: AccountUser | null;
  googleClientId: string;
};

export async function fetchSession(): Promise<SessionPayload> {
  return parse(await fetch("/api/session", { credentials: "include" }));
}

export function keeplyDeviceName() {
  if (typeof navigator === "undefined") return "Unknown device";
  const ua = navigator.userAgent;
  const platform = navigator.platform || "Device";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  return `${platform} · ${browser}`.slice(0, 80);
}

export async function registerAccount(input: { email: string; password: string; name: string }) {
  return parse(
    await fetch("/api/auth/register", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...input, deviceName: keeplyDeviceName() }),
    }),
  ) as Promise<{ user: AccountUser; quota: QuotaSnapshot }>;
}

export async function loginAccount(input: { email: string; password: string }) {
  return parse(
    await fetch("/api/auth/login", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...input, deviceName: keeplyDeviceName() }),
    }),
  ) as Promise<{ user: AccountUser; quota: QuotaSnapshot }>;
}

export async function loginGoogle(credential: string) {
  return parse(
    await fetch("/api/auth/google", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential, deviceName: keeplyDeviceName() }),
    }),
  ) as Promise<{ user: AccountUser; quota: QuotaSnapshot }>;
}

export async function loadChatsOnServer() {
  return parse(await fetch("/api/chats", { credentials: "include" })) as Promise<{ chats: unknown[] }>;
}

export async function saveChatsOnServer(chats: unknown[]) {
  return parse(
    await fetch("/api/chats", {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chats }),
    }),
  );
}

export async function logoutAccount() {
  return parse(await fetch("/api/auth/logout", { method: "POST", credentials: "include" }));
}

export async function describeOnServer(payload: unknown) {
  return parse(
    await fetch("/api/describe", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
  );
}

export async function useChatQuota() {
  return parse(
    await fetch("/api/chat-use", {
      method: "POST",
      credentials: "include",
    }),
  );
}

export async function askOnServer(question: string, notes: Note[], history: { role: string; text: string }[] = [], fromChat = false) {
  return parse(
    await fetch("/api/ask", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question,
        fromChat,
        history,
        notes: notes.slice(0, 12).map((note) => ({
          title: note.title,
          summary: note.summary.slice(0, 220),
          createdAt: note.createdAt,
          sourceName: note.sourceName,
          bullets: note.bullets?.slice(0, 3),
          extractedText: note.extractedText?.slice(0, 400),
        })),
      }),
    }),
  );
}

export async function inspectUrl(url: string) {
  return parse(
    await fetch("/api/inspect-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    }),
  );
}

export async function fetchRemoteFile(url: string) {
  const response = await fetch("/api/fetch-file", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({ error: "Download failed" }));
    throw new Error(data.error || "Download failed");
  }
  const blob = await response.blob();
  const name = response.headers.get("X-Keeply-Filename") || "download";
  return { blob, name };
}

export async function demoUpgrade() {
  return parse(await fetch("/api/billing/demo-upgrade", { method: "POST", credentials: "include" }));
}

export async function demoDowngrade() {
  return parse(await fetch("/api/billing/demo-downgrade", { method: "POST", credentials: "include" }));
}

export async function startCheckout() {
  return parse(await fetch("/api/billing/checkout", { method: "POST", credentials: "include" }));
}
