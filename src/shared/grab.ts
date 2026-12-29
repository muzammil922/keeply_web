export type GrabQuality = "best" | "1080" | "720" | "480" | "audio" | "image" | "png" | "thumbnail";

export type GrabTarget = {
  id: string;
  label: string;
  detail: string;
};

export type GrabProbe = {
  title: string;
  duration: number | null;
  thumbnail: string | null;
  uploader: string | null;
  extractor: string | null;
  webpageUrl: string;
  isLive: boolean;
  kind: string;
};

export type GrabStoredFile = {
  target: string;
  label: string;
  name: string;
  size: number;
  location: string;
  url: string;
};

export type GrabJob = {
  id: string;
  url: string;
  quality: GrabQuality;
  target: string;
  status: "queued" | "probing" | "downloading" | "processing" | "saving" | "done" | "error" | "cancelled";
  progress: number;
  downloaded_bytes: number | null;
  total_bytes: number | null;
  speed: number | null;
  eta: number | null;
  title: string | null;
  thumbnail: string | null;
  files: GrabStoredFile[];
  error: string | null;
  createdAt: string;
  updatedAt: string;
};

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/grab${path}`, {
    ...init,
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) {
    throw new Error(friendlyGrabError(String(data.error || data.detail || "The grabber service refused that request.")));
  }
  return data as T;
}

export async function grabHealth() {
  return call<{ ok: boolean; ffmpeg: boolean; storage: string[] }>("/health");
}

export async function grabTargets() {
  return call<{ default: string; targets: GrabTarget[] }>("/targets");
}

export async function grabProbe(url: string) {
  return call<GrabProbe>("/probe", { method: "POST", body: JSON.stringify({ url }) });
}

export async function grabStart(
  url: string,
  quality: GrabQuality,
  preview?: { title?: string | null; thumbnail?: string | null },
) {
  return call<GrabJob>("/jobs", {
    method: "POST",
    body: JSON.stringify({
      url,
      quality,
      target: "local",
      title: preview?.title || undefined,
      thumbnail: preview?.thumbnail || undefined,
    }),
  });
}

/** Pull a finished grab into the browser so it lands on this device. */
export function downloadGrabFile(file: GrabStoredFile) {
  const link = document.createElement("a");
  link.href = grabFileHref(file.url);
  link.download = file.name;
  link.rel = "noreferrer";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export async function grabJobs() {
  return call<{ jobs: GrabJob[] }>("/jobs");
}

export async function grabCancel(id: string) {
  return call<{ ok: boolean }>(`/jobs/${id}/cancel`, { method: "POST" });
}

export async function grabRetry(id: string) {
  return call<GrabJob>(`/jobs/${id}/retry`, { method: "POST" });
}

export async function grabRemove(id: string) {
  return call<{ ok: boolean }>(`/jobs/${id}`, { method: "DELETE" });
}

export function isGrabActive(job: GrabJob) {
  return job.status !== "done" && job.status !== "error" && job.status !== "cancelled";
}

/** Local files are served by the grabber; route them through the Keeply proxy. */
export function grabFileHref(url: string) {
  return url.startsWith("/api/files/") ? `/api/grab${url.slice("/api".length)}` : url;
}

export function formatBytes(value: number | null | undefined) {
  if (!value) return "—";
  const units = ["B", "KB", "MB", "GB"];
  let size = value;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${size.toFixed(size >= 10 || unit === 0 ? 0 : 1)} ${units[unit]}`;
}

export function formatDuration(value: number | null | undefined) {
  if (!value) return null;
  const total = Math.round(value);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return hours
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
    : `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function formatEta(value: number | null | undefined) {
  if (value == null || value < 0) return null;
  const total = Math.round(value);
  if (total < 60) return `${total}s left`;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours) return `${hours}h ${minutes}m left`;
  return seconds ? `${minutes}m ${seconds}s left` : `${minutes}m left`;
}

export function friendlyGrabError(message: string) {
  const text = message.replace(/\s+/g, " ").trim();
  const lower = text.toLowerCase();
  if (!text) return "Could not read that link.";
  if (lower.includes("403") || lower.includes("forbidden")) return "This site blocked that link.";
  if (lower.includes("404") || lower.includes("not found")) return "That link was not found.";
  if (lower.includes("sign in") || lower.includes("not a bot") || lower.includes("login")) {
    return "That site needs a sign-in before the file can be read.";
  }
  if (lower.includes("no video")) return "That post has no video. Try Image or Thumbnail.";
  if (lower.includes("no thumbnail")) return "That link has no thumbnail.";
  if (lower.includes("picture links") || lower.includes("image is for")) {
    return "This link is a video. Pick Thumbnail for the preview image.";
  }
  if (lower.includes("unsupported url") || lower.includes("not a valid url")) {
    return "That link is not a video or image.";
  }
  if (lower.includes("too large")) return "That file is too large.";
  if (text.length > 90 || lower.includes("httperror") || lower.includes("caused by") || lower.includes("unable to download")) {
    return "Could not read that link.";
  }
  return text;
}

export function grabKindLabel(quality: GrabQuality) {
  if (quality === "audio") return "MP3";
  if (quality === "image" || quality === "png") return "image";
  if (quality === "thumbnail") return "thumbnail";
  return "MP4";
}

export function grabQualityLabel(quality: GrabQuality) {
  if (quality === "image" || quality === "png") return "Image";
  if (quality === "thumbnail") return "Thumbnail";
  if (quality === "audio") return "MP3";
  if (quality === "best") return "Best MP4";
  return `${quality}p MP4`;
}
