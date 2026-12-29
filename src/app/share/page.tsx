"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { GooButton, GooCard, GooLink } from "@/features/shell/GooBox";
import { takePendingFile } from "@/shared/db";
import { isAllowedFile, persistBlob, readIncomingShare } from "@/shared/files";
import { useAppPath } from "@/shared/appPath";
import { assertNoteRoom, createNoteFromFile } from "@/shared/notes";

function ShareInner() {
  const router = useRouter();
  const path = useAppPath();
  const params = useSearchParams();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>("");
  const [message, setMessage] = useState("Preparing shared item...");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function load() {
      const pending = await takePendingFile();
      if (pending) {
        setFile(pending);
        setMessage("");
        return;
      }
      if (params.get("incoming") === "1") {
        const incoming = await readIncomingShare();
        if (incoming.files[0]) {
          setFile(incoming.files[0]);
          setMessage("");
          return;
        }
        if (incoming.url || incoming.text) {
          setError("This share only included a page link. Keeply can save a file you share, or a direct file link you are allowed to keep.");
          setMessage("");
          return;
        }
      }
      setMessage("");
      setError("No file is ready. Upload a file to continue.");
    }
    load().catch(() => setError("Could not read the shared item."));
  }, [params]);

  useEffect(() => {
    if (!file) return;
    if (file.type.startsWith("image/") || file.type.startsWith("video/")) {
      const url = URL.createObjectURL(file);
      setPreview(url);
      return () => URL.revokeObjectURL(url);
    }
  }, [file]);

  async function downloadOnly() {
    if (!file) return;
    setBusy(true);
    try {
      await persistBlob(file, file.name);
      router.push(path("/library"));
    } catch {
      setError("Could not save this file on the device.");
    } finally {
      setBusy(false);
    }
  }

  async function describeOnly() {
    if (!file) return;
    if (!isAllowedFile(file)) {
      setError("This file type cannot be described.");
      return;
    }
    setBusy(true);
    try {
      await assertNoteRoom();
      const saved = await persistBlob(file, file.name);
      await createNoteFromFile(file, saved);
      if (Notification.permission === "default") {
        Notification.requestPermission().catch(() => undefined);
      }
      router.push(path("/notes"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Describe failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-banner">
        <div className="site-wrap">
          <h1>What should Keeply do?</h1>
          <p className="muted">Download saves the file in this browser. Describe also writes a named note and a reminder for tomorrow.</p>
        </div>
      </div>
      <div className="page">
        <div className="site-wrap stack">
          {message ? <p className="muted">{message}</p> : null}
          {file ? <p><strong>{file.name}</strong></p> : null}
          {preview && file?.type.startsWith("image/") ? <img className="preview" src={preview} alt="" /> : null}
          {preview && file?.type.startsWith("video/") ? <video className="preview" src={preview} controls /> : null}
          {error ? (
            <div className="empty">
              <p className="error">{error}</p>
              <GooLink dark href={path("/upload")}>Upload a file</GooLink>
            </div>
          ) : null}
          <div className="choice-grid">
            <GooCard className="choice">
              <p className="eyebrow">Save</p>
              <h2>Download</h2>
              <p className="muted">Keep the file in your library and save a copy on this computer.</p>
              <GooButton dark disabled={!file || busy} onClick={downloadOnly}>Download</GooButton>
            </GooCard>
            <GooCard className="choice">
              <p className="eyebrow">Notes</p>
              <h2>Describe</h2>
              <p className="muted">Create a named note, then remind you to review it tomorrow.</p>
              <GooButton dark disabled={!file || busy} onClick={describeOnly}>Describe</GooButton>
            </GooCard>
          </div>
        </div>
      </div>
    </>
  );
}

export default function SharePage() {
  return (
    <Suspense fallback={<div className="page"><div className="site-wrap"><p className="muted">Loading share...</p></div></div>}>
      <ShareInner />
    </Suspense>
  );
}
