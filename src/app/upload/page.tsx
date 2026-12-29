"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { GooButton, GooCard } from "@/features/shell/GooBox";
import { inspectUrl, fetchRemoteFile } from "@/shared/api";
import { setPendingFile } from "@/shared/db";
import { useAppPath } from "@/shared/appPath";
import { isAllowedFile, looksLikeBlockedPage } from "@/shared/files";

export default function UploadPage() {
  const router = useRouter();
  const path = useAppPath();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onFiles(list: FileList | null) {
    if (!list?.length) return;
    const file = list[0];
    if (!isAllowedFile(file)) {
      setError("Choose an image, video, audio file, or PDF.");
      return;
    }
    await setPendingFile(file);
    router.push(path("/share"));
  }

  async function onPasteUrl() {
    setError("");
    if (looksLikeBlockedPage(url)) {
      setError("Page links from social or streaming sites cannot be saved. Upload the file itself, or paste a direct file link you are allowed to keep.");
      return;
    }
    setBusy(true);
    try {
      await inspectUrl(url);
      const remote = await fetchRemoteFile(url);
      const file = new File([remote.blob], remote.name, { type: remote.blob.type });
      await setPendingFile(file);
      router.push(path("/share"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not use that link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-banner">
        <div className="site-wrap">
          <h1>Upload a file</h1>
          <p className="muted">Choose a file you own, or paste a direct file link you are allowed to keep.</p>
        </div>
      </div>
      <div className="page">
        <div className="site-wrap">
          <GooCard className="stack upload-panel">
            <label className="drop">
              <strong>Choose a file</strong>
              <p className="muted">Image, video, audio, or PDF</p>
              <input type="file" hidden accept="image/*,video/*,audio/*,application/pdf" onChange={(e) => onFiles(e.target.files)} />
            </label>
            <input className="field" placeholder="https://example.com/file.pdf" value={url} onChange={(e) => setUrl(e.target.value)} />
            <GooButton dark disabled={busy || !url} onClick={onPasteUrl}>
              {busy ? "Checking link..." : "Open direct file link"}
            </GooButton>
            {error ? <p className="error">{error}</p> : null}
          </GooCard>
        </div>
      </div>
    </>
  );
}
