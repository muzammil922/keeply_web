"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Play, Square, Trash2 } from "lucide-react";
import { GooButton, GooCard } from "@/features/shell/GooBox";
import {
  downloadGrabFile,
  formatBytes,
  formatDuration,
  formatEta,
  friendlyGrabError,
  grabCancel,
  grabHealth,
  grabJobs,
  grabKindLabel,
  grabProbe,
  grabQualityLabel,
  grabRemove,
  grabRetry,
  grabStart,
  grabFileHref,
  isGrabActive,
  type GrabJob,
  type GrabProbe,
  type GrabQuality,
} from "@/shared/grab";

const VIDEO_QUALITIES: { id: GrabQuality; label: string }[] = [
  { id: "best", label: "Best" },
  { id: "1080", label: "1080p" },
  { id: "720", label: "720p" },
  { id: "480", label: "480p" },
];

const STATUS_TEXT: Record<GrabJob["status"], string> = {
  queued: "Queued",
  probing: "Reading link",
  downloading: "Downloading",
  processing: "Finishing file",
  saving: "Saving",
  done: "Ready",
  error: "Failed",
  cancelled: "Cancelled",
};

function waitingForDevice(job: GrabJob) {
  return job.status === "done" && job.files.length > 0;
}

function canResume(job: GrabJob) {
  return job.status === "error" || job.status === "cancelled";
}

function grabKey(value: string) {
  try {
    const parsed = new URL(value);
    const host = parsed.hostname.replace(/^www\./, "");
    if (host === "youtu.be") return parsed.pathname.replace(/^\//, "");
    if (host.endsWith("youtube.com")) {
      return parsed.searchParams.get("v") || parsed.pathname.split("/").filter(Boolean).pop() || value;
    }
    return value;
  } catch {
    return value;
  }
}

function sameGrab(left: string, right: string) {
  return left === right || grabKey(left) === grabKey(right);
}

function GrabThumb({ src }: { src: string | null | undefined }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="grab-thumb" src={src} alt="" referrerPolicy="no-referrer" />
  ) : (
    <div className="grab-thumb" />
  );
}

export default function GrabPage() {
  const [url, setUrl] = useState("");
  const [kind, setKind] = useState<"video" | "audio" | "image" | "thumbnail">("video");
  const [quality, setQuality] = useState<GrabQuality>("best");
  const [online, setOnline] = useState<boolean | null>(null);
  const [ffmpeg, setFfmpeg] = useState(true);
  const [probe, setProbe] = useState<GrabProbe | null>(null);
  const [probing, setProbing] = useState(false);
  const [jobs, setJobs] = useState<GrabJob[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lastProbed = useRef("");
  const handedOff = useRef(new Set<string>());
  const seenActive = useRef(new Set<string>());

  const chosenQuality: GrabQuality =
    kind === "thumbnail" ? "thumbnail" : kind === "image" ? "image" : kind === "audio" ? "audio" : quality;
  const link = url.trim();
  const previewOpen = Boolean((probe || probing) && !jobs.some((job) => sameGrab(job.url, link)));

  const refreshJobs = useCallback(async () => {
    try {
      const data = await grabJobs();
      setJobs(data.jobs);
    } catch {
      setOnline(false);
    }
  }, []);

  useEffect(() => {
    const incoming = new URLSearchParams(window.location.search).get("url");
    if (incoming) setUrl(incoming);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const health = await grabHealth();
        if (!alive) return;
        setOnline(true);
        setFfmpeg(health.ffmpeg);
      } catch {
        if (alive) setOnline(false);
        return;
      }
      await refreshJobs();
    })();
    return () => {
      alive = false;
    };
  }, [refreshJobs]);

  useEffect(() => {
    if (!jobs.some((job) => isGrabActive(job) || waitingForDevice(job))) return;
    const timer = setInterval(refreshJobs, 1000);
    return () => clearInterval(timer);
  }, [jobs, refreshJobs]);

  useEffect(() => {
    if (online !== true) return;
    const timer = setInterval(refreshJobs, 60_000);
    return () => clearInterval(timer);
  }, [online, refreshJobs]);

  useEffect(() => {
    for (const job of jobs) {
      if (!waitingForDevice(job)) continue;
      for (const file of job.files) {
        const key = `${job.id}:${file.name}`;
        if (handedOff.current.has(key)) continue;
        handedOff.current.add(key);
        downloadGrabFile(file);
      }
    }
  }, [jobs]);

  useEffect(() => {
    for (const job of jobs) {
      if (isGrabActive(job) || waitingForDevice(job)) seenActive.current.add(job.id);
      if (job.status !== "done" || !seenActive.current.has(job.id)) continue;
      seenActive.current.delete(job.id);
      if (!sameGrab(job.url, link)) continue;
      setUrl("");
      setProbe(null);
      lastProbed.current = "";
    }
  }, [jobs, link]);

  useEffect(() => {
    if (!online || link.length < 8) {
      setError("");
      return;
    }
    if (link === lastProbed.current) return;
    const timer = setTimeout(async () => {
      lastProbed.current = link;
      setProbing(true);
      setError("");
      try {
        setProbe(await grabProbe(link));
      } catch (err) {
        setProbe(null);
        setError(err instanceof Error ? err.message : "Could not read that link.");
      } finally {
        setProbing(false);
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [link, online]);

  useEffect(() => {
    if (!probe) return;
    setKind((current) => {
      if (current === "thumbnail") return current;
      if (probe.kind === "image") return "image";
      return current === "image" ? "video" : current;
    });
  }, [probe]);

  async function onGrab() {
    if (!link) return;
    setError("");
    setBusy(true);
    try {
      const job = await grabStart(link, chosenQuality, probe || undefined);
      setJobs((current) => [job, ...current]);
      await refreshJobs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start that download.");
    } finally {
      setBusy(false);
    }
  }

  async function onRemove(job: GrabJob) {
    try {
      if (isGrabActive(job)) {
        await grabCancel(job.id);
        for (let attempt = 0; attempt < 16; attempt += 1) {
          const latest = (await grabJobs()).jobs.find((item) => item.id === job.id);
          if (!latest || !isGrabActive(latest)) break;
          await new Promise((resolve) => setTimeout(resolve, 250));
        }
      }
      await grabRemove(job.id);
      await refreshJobs();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove that download.");
    }
  }

  const activeCount = useMemo(() => jobs.filter(isGrabActive).length, [jobs]);

  return (
    <>
      <div className="page-banner">
        <div className="site-wrap">
          <h1>Grab a video or image</h1>
          <p className="muted">
            Paste a link you own or are allowed to keep. Grab detects a video or an image, then the file downloads to this device.
          </p>
        </div>
      </div>

      <div className="page">
        <div className="site-wrap">
          {online === false ? (
            <GooCard className="stack">
              <strong>Grabber service is not reachable.</strong>
              <p className="muted">
                Start it locally, then set <code>GRABBER_ORIGIN</code> on the API project.
              </p>
              <pre className="grab-code">cd apps/grabber{`\n`}run.ps1</pre>
            </GooCard>
          ) : (
            <div className="grab-layout">
              <GooCard className="stack">
                <label className="grab-label" htmlFor="grab-url">
                  Link
                </label>
                <input
                  id="grab-url"
                  className="field"
                  placeholder="https://www.youtube.com/watch?v=..."
                  value={url}
                  spellCheck={false}
                  onChange={(event) => {
                    setUrl(event.target.value);
                    if (event.target.value.trim() !== lastProbed.current) setProbe(null);
                  }}
                />

                <div>
                  <span className="grab-label">Save as</span>
                  <div className="grab-choice" role="group" aria-label="Save as">
                    <button type="button" aria-pressed={kind === "video"} onClick={() => setKind("video")}>
                      MP4 video
                    </button>
                    <button type="button" aria-pressed={kind === "audio"} onClick={() => setKind("audio")}>
                      MP3 audio
                    </button>
                    <button
                      type="button"
                      aria-pressed={kind === "image"}
                      disabled={probe?.kind === "video"}
                      onClick={() => setKind("image")}
                    >
                      Image
                    </button>
                    <button type="button" aria-pressed={kind === "thumbnail"} onClick={() => setKind("thumbnail")}>
                      Thumbnail
                    </button>
                  </div>
                </div>

                {kind === "video" ? (
                  <div>
                    <span className="grab-label">Quality</span>
                    <div className="grab-choice" role="group" aria-label="Video quality">
                      {VIDEO_QUALITIES.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={quality === item.id}
                          onClick={() => setQuality(item.id)}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : kind === "audio" ? (
                  <p className="muted">MP3 keeps only the sound, at 192 kbps.</p>
                ) : kind === "image" ? (
                  <p className="muted">Image saves in its original format, such as JPG, PNG, WebP, or SVG.</p>
                ) : (
                  <p className="muted">Thumbnail saves the preview image in its original format, such as JPG, PNG, WebP, or SVG.</p>
                )}

                <GooButton dark disabled={busy || !url.trim() || online !== true} onClick={onGrab}>
                  {busy ? "Starting..." : `Grab ${grabKindLabel(chosenQuality)}`}
                </GooButton>

                {error ? <p className="error">{error}</p> : null}
                {!ffmpeg ? (
                  <p className="error">ffmpeg was not found. High quality merges and mp3 need it installed.</p>
                ) : null}
              </GooCard>

              <GooCard className="stack">
                <div className="grab-job-head">
                  <strong>Downloads</strong>
                  <span className="grab-chip">{activeCount ? `${activeCount} running` : "Idle"}</span>
                </div>
                {previewOpen ? (
                  <div className="row grab-job grab-preview">
                    <div className="grab-job-media">
                      <GrabThumb src={probe?.thumbnail} />
                      <div>
                        <strong className="grab-title">{probe?.title || (probing ? "Reading that link..." : "Ready to grab")}</strong>
                        <p className="grab-facts">
                          {probe?.uploader ? <span>{probe.uploader}</span> : null}
                          {formatDuration(probe?.duration) ? <span>{formatDuration(probe?.duration)}</span> : null}
                          {probe?.kind === "image" ? <span>Image</span> : probe?.extractor ? <span>{probe.extractor}</span> : null}
                          {probe?.isLive ? <span>Live right now</span> : null}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : null}
                {jobs.length === 0 && !previewOpen ? (
                  <div className="grab-empty">
                    <span className="grab-empty-icon" aria-hidden="true">
                      <Download size={28} />
                    </span>
                    <strong>No downloads yet</strong>
                    <p className="muted">Paste a video or image link, then grab it. Your files will show up here.</p>
                  </div>
                ) : (
                  <div className="list">
                    {jobs.map((job) => {
                      const percent = Math.round((job.progress || 0) * 100);
                      const title = job.title || (sameGrab(job.url, link) ? probe?.title : null) || job.url;
                      const thumb = job.thumbnail || (sameGrab(job.url, link) ? probe?.thumbnail : null);
                      return (
                        <div className="row grab-job" key={job.id}>
                          <div className="grab-job-media">
                            <GrabThumb src={thumb} />
                            <div>
                              <div className="grab-job-head">
                                <strong className="grab-title">{title}</strong>
                                <button
                                  className="grab-icon"
                                  type="button"
                                  aria-label="Remove download"
                                  onClick={() => onRemove(job)}
                                >
                                  <Trash2 size={16} />
                                </button>
                              </div>
                              <p className="grab-facts">
                                <span>{grabQualityLabel(job.quality)}</span>
                              </p>
                            </div>
                          </div>
                          {isGrabActive(job) ? (
                            <>
                              <div className="grab-progress">
                                <div className="grab-bar">
                                  <span style={{ width: `${percent}%` }} />
                                </div>
                                <strong>{percent}%</strong>
                              </div>
                              <p className="grab-facts">
                                {job.downloaded_bytes || job.total_bytes ? (
                                  <span>
                                    {formatBytes(job.downloaded_bytes)} / {formatBytes(job.total_bytes)}
                                  </span>
                                ) : (
                                  <span>{STATUS_TEXT[job.status]}...</span>
                                )}
                                {job.speed ? <span>{formatBytes(job.speed)}/s</span> : null}
                                {formatEta(job.eta) ? <span>{formatEta(job.eta)}</span> : null}
                              </p>
                            </>
                          ) : null}
                          {job.files.map((file) => (
                            <p className="grab-facts" key={file.location}>
                              <a href={grabFileHref(file.url)} download={file.name} rel="noreferrer">
                                Download {file.name}
                              </a>
                            </p>
                          ))}
                          {job.error ? <p className="error">{friendlyGrabError(job.error)}</p> : null}
                          <div className="grab-job-foot">
                            {isGrabActive(job) ? (
                              <button
                                className="grab-icon"
                                type="button"
                                aria-label="Stop download"
                                onClick={() => grabCancel(job.id).then(refreshJobs)}
                              >
                                <Square size={16} fill="currentColor" />
                              </button>
                            ) : null}
                            {canResume(job) ? (
                              <button
                                className="grab-icon"
                                type="button"
                                aria-label="Resume download"
                                onClick={() => grabRetry(job.id).then(refreshJobs)}
                              >
                                <Play size={16} fill="currentColor" />
                              </button>
                            ) : null}
                            <span className="grab-chip" data-state={job.status}>
                              {job.status === "done" && !job.files.length ? "Downloaded" : STATUS_TEXT[job.status]}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </GooCard>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
