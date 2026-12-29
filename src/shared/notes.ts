import { describeOnServer, fetchSession } from "./api";
import { getFile, listNotes, saveFileRecord, saveNote } from "./db";
import { extractDescribePayload } from "./describe";
import type { Note, SavedFile } from "./types";

export async function noteLimit() {
  try {
    const session = await fetchSession();
    return session.quota.noteLimit || 10;
  } catch {
    return 10;
  }
}

export async function notesRemaining() {
  const [notes, limit] = await Promise.all([listNotes(), noteLimit()]);
  return { used: notes.length, limit, left: Math.max(0, limit - notes.length) };
}

export async function assertNoteRoom() {
  const room = await notesRemaining();
  if (room.left <= 0) {
    throw new Error(`Free keeps ${room.limit} notes. Upgrade to Plus for more.`);
  }
  return room;
}

export async function createNoteFromFile(file: File, existing?: SavedFile) {
  await assertNoteRoom();
  const saved =
    existing ??
    ({
      id: crypto.randomUUID(),
      name: file.name,
      mimeType: file.type || "application/octet-stream",
      size: file.size,
      createdAt: new Date().toISOString(),
      blob: file,
    } satisfies SavedFile);
  if (!existing) await saveFileRecord(saved);

  const payload = await extractDescribePayload(file);
  const result = await describeOnServer(payload);
  const extractedText = [payload.extractedText, result.summary, ...(result.bullets || [])].filter(Boolean).join("\n").slice(0, 8000);
  const note: Note = {
    id: crypto.randomUUID(),
    title: result.title,
    summary: result.summary,
    bullets: result.bullets || [],
    skillHint: result.skillHint,
    sourceFileId: saved.id,
    sourceName: file.name,
    extractedText,
    createdAt: new Date().toISOString(),
    reminderAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    reminded: false,
  };
  await saveNote(note);
  return { note, quota: result.quota };
}

export async function createNoteFromSavedFile(fileId: string) {
  const saved = await getFile(fileId);
  if (!saved) throw new Error("That file is not in the library.");
  const file = new File([saved.blob], saved.name, { type: saved.mimeType });
  return createNoteFromFile(file, saved);
}
