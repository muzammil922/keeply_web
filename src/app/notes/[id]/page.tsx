"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { GooButton, GooCard } from "@/features/shell/GooBox";
import { useAppPath } from "@/shared/appPath";
import { deleteNote, getNote } from "@/shared/db";
import type { Note } from "@/shared/types";

export default function NoteDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const path = useAppPath();
  const [note, setNote] = useState<Note | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    getNote(params.id).then((value) => {
      if (!value) setMissing(true);
      else setNote(value);
    });
  }, [params.id]);

  if (missing) {
    return (
      <div className="page">
        <div className="site-wrap">
          <p className="error">Note not found.</p>
        </div>
      </div>
    );
  }
  if (!note) {
    return (
      <div className="page">
        <div className="site-wrap">
          <p className="muted">Loading note...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="page-banner">
        <div className="site-wrap article">
          <Link className="back-link" href={path("/notes")}>Back to notes</Link>
          <h1>{note.title}</h1>
          <p className="muted">{note.sourceName} · {new Date(note.createdAt).toLocaleString()}</p>
        </div>
      </div>
      <div className="page">
        <GooCard className="site-wrap article stack">
          <p>{note.summary}</p>
          <ul>
            {note.bullets.map((bullet) => (
              <li key={bullet}>{bullet}</li>
            ))}
          </ul>
          <p><strong>Tomorrow:</strong> {note.skillHint}</p>
          <p className="muted">Reminder set for {new Date(note.reminderAt).toLocaleString()}</p>
          <GooButton
            dark
            className="btn-danger"
            onClick={async () => {
              await deleteNote(note.id);
              router.push(path("/notes"));
            }}
          >
            Delete note
          </GooButton>
        </GooCard>
      </div>
    </>
  );
}
