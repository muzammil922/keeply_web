import { saveFileRecord } from "./db";
import type { SavedFile } from "./types";

const BLOCKED = [
  "youtube.com",
  "youtu.be",
  "instagram.com",
  "tiktok.com",
  "facebook.com",
  "twitter.com",
  "x.com",
  "netflix.com",
  "vimeo.com",
];

export function isAllowedFile(file: File) {
  return (
    file.type.startsWith("image/") ||
    file.type.startsWith("video/") ||
    file.type.startsWith("audio/") ||
    file.type === "application/pdf" ||
    file.name.toLowerCase().endsWith(".pdf")
  );
}

export function looksLikeBlockedPage(url: string) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return BLOCKED.some((part) => host === part || host.endsWith(`.${part}`));
  } catch {
    return false;
  }
}

export async function persistBlob(blob: Blob, name: string) {
  const record: SavedFile = {
    id: crypto.randomUUID(),
    name,
    mimeType: blob.type || "application/octet-stream",
    size: blob.size,
    createdAt: new Date().toISOString(),
    blob,
  };
  await saveFileRecord(record);
  downloadBlob(blob, name);
  return record;
}

let capturedDownloads: { blob: Blob; name: string }[] | null = null;

export async function captureDownloads<T>(fn: () => Promise<T>): Promise<{ result: T; downloads: { blob: Blob; name: string }[] }> {
  const prev = capturedDownloads;
  const list: { blob: Blob; name: string }[] = [];
  capturedDownloads = list;
  try {
    const result = await fn();
    return { result, downloads: list };
  } finally {
    capturedDownloads = prev;
  }
}

export function downloadBlob(blob: Blob, name: string) {
  if (capturedDownloads) {
    capturedDownloads.push({ blob, name });
    return;
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function readIncomingShare(): Promise<{ title: string; text: string; url: string; files: File[] }> {
  const cache = await caches.open("keeply-share-v1");
  const metaRes = await cache.match("/share-meta");
  const meta = metaRes ? ((await metaRes.json()) as { title: string; text: string; url: string; fileCount: number }) : { title: "", text: "", url: "", fileCount: 0 };
  const files: File[] = [];
  for (let i = 0; i < meta.fileCount; i += 1) {
    const res = await cache.match(`/share-file-${i}`);
    if (!res) continue;
    const blob = await res.blob();
    const name = decodeURIComponent(res.headers.get("X-Keeply-Filename") || `shared-${i}`);
    files.push(new File([blob], name, { type: blob.type }));
  }
  return { ...meta, files };
}
