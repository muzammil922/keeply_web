"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GooButton } from "@/features/shell/GooBox";
import { useAppPath } from "@/shared/appPath";
import { listNotes } from "@/shared/db";
import { isAllowedFile } from "@/shared/files";
import { createNoteFromFile, notesRemaining } from "@/shared/notes";
import { useKeeplySession } from "@/shared/session";
import type { Note } from "@/shared/types";

export default function NotesPage() {
  const session = useKeeplySession();
  const path = useAppPath();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [room, setRoom] = useState({ used: 0, limit: 10, left: 10 });

  async function refresh() {
    const [nextNotes, nextRoom] = await Promise.all([listNotes(), notesRemaining()]);
    setNotes(nextNotes);
    setRoom(nextRoom);
  }

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [session?.quota.noteLimit]);

  async function onUpload(list: FileList | null) {
    const file = list?.[0];
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    if (!isAllowedFile(file)) {
      setError("Choose an image, video, audio file, or PDF.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const made = await createNoteFromFile(file);
      await refresh();
      window.dispatchEvent(new Event("keeply-quota"));
      router.push(path(`/notes/${made.note.id}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not make that note.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-banner">
        <div className="site-wrap">
          <h1>Notes</h1>
          <p className="muted">Notes from a file you upload, or from a video Keeply extracts. {room.used}/{room.limit} used.</p>
        </div>
      </div>
      <div className="page">
        <div className="site-wrap stack">
          {room.left <= 0 ? (
            <p className="muted">
              This plan keeps {room.limit} notes. <Link href={path("/settings")}>Upgrade to Plus</Link> for more. AI limits stay the same until then.
            </p>
          ) : (
            <div className="btn-row">
              <GooButton dark disabled={busy} onClick={() => fileRef.current?.click()}>
                {busy ? "Making note..." : "Upload"}
              </GooButton>
              <input
                ref={fileRef}
                type="file"
                hidden
                accept="image/*,video/*,audio/*,application/pdf"
                onChange={(event) => onUpload(event.target.files)}
              />
            </div>
          )}
          {error ? <p className="error">{error}</p> : null}
          {loading ? <p className="muted">Loading notes...</p> : null}
          {!loading && notes.length === 0 ? (
            <div className="empty">
              <p className="muted">Upload a file or video and make a note to start.</p>
            </div>
          ) : null}
          {notes.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Note</th>
                    <th>Source</th>
                    <th>Date</th>
                  </tr>
                </thead>
                <tbody>
                  {notes.map((note) => (
                    <tr key={note.id}>
                      <td><Link href={path(`/notes/${note.id}`)}><strong>{note.title}</strong></Link></td>
                      <td className="muted">{note.sourceName}</td>
                      <td className="muted">{new Date(note.createdAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
