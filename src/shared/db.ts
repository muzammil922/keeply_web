import { openDB, type DBSchema } from "idb";
import type { Note, SavedFile } from "./types";

interface KeeplyDB extends DBSchema {
  files: { key: string; value: SavedFile };
  notes: { key: string; value: Note };
  pending: { key: string; value: { id: string; file: File } };
}

let dbPromise: ReturnType<typeof openDB<KeeplyDB>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<KeeplyDB>("keeply", 2, {
      upgrade(db, oldVersion) {
        if (oldVersion < 1) {
          db.createObjectStore("files", { keyPath: "id" });
          db.createObjectStore("notes", { keyPath: "id" });
        }
        if (oldVersion < 2 && !db.objectStoreNames.contains("pending")) {
          db.createObjectStore("pending", { keyPath: "id" });
        }
      },
    });
  }
  return dbPromise;
}

export async function saveFileRecord(file: SavedFile) {
  const db = await getDb();
  await db.put("files", file);
}

export async function listFiles() {
  const db = await getDb();
  const files = await db.getAll("files");
  return files.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getFile(id: string) {
  const db = await getDb();
  return db.get("files", id);
}

export async function deleteFile(id: string) {
  const db = await getDb();
  await db.delete("files", id);
}

export async function saveNote(note: Note) {
  const db = await getDb();
  await db.put("notes", note);
}

export async function listNotes() {
  const db = await getDb();
  const notes = await db.getAll("notes");
  return notes.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getNote(id: string) {
  const db = await getDb();
  return db.get("notes", id);
}

export async function deleteNote(id: string) {
  const db = await getDb();
  await db.delete("notes", id);
}

export async function setPendingFile(file: File) {
  const db = await getDb();
  await db.put("pending", { id: "current", file });
}

export async function takePendingFile() {
  const db = await getDb();
  const row = await db.get("pending", "current");
  if (row) await db.delete("pending", "current");
  return row?.file ?? null;
}
