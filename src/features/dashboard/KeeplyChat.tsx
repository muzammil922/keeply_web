"use client";

import Link from "next/link";
import { Paperclip, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { GRAB_STATUS_TEXT, grabChoices, grabFacts, grabPercent, grabSnapshot, grabStatusText, handOffGrab, notesToPdf, runDeskTool, videoPromptFromNotes } from "@/features/dashboard/chatWork";
import { DESK_TOOLS, findDeskTool, findUrl, grabFollowUpQuality, planDesk } from "@/features/dashboard/desk";
import { askOnServer, fetchRemoteFile, inspectUrl, loadChatsOnServer, saveChatsOnServer, useChatQuota } from "@/shared/api";
import { deleteFile, deleteNote, getFile, listFiles, listNotes } from "@/shared/db";
import { downloadBlob, isAllowedFile, looksLikeBlockedPage, persistBlob } from "@/shared/files";
import { formatDuration, grabCancel, grabHealth, grabJobs, grabProbe, grabQualityLabel, grabStart, isGrabActive, type GrabJob, type GrabProbe, type GrabQuality } from "@/shared/grab";
import { createNoteFromFile, createNoteFromSavedFile, notesRemaining } from "@/shared/notes";
import { useKeeplySession } from "@/shared/session";
import type { Note, SavedFile } from "@/shared/types";

type ChatAction =
  | { type: "pick"; label: string; purpose: "note" | "upload" | "tool"; tool?: string }
  | { type: "grab"; label: string; url: string; quality: GrabQuality }
  | { type: "stop-grab"; label: string; jobId: string }
  | { type: "open"; label: string; href: string }
  | { type: "library-save"; label: string; fileId: string }
  | { type: "library-delete"; label: string; fileId: string }
  | { type: "library-note"; label: string; fileId: string }
  | { type: "note-delete"; label: string; noteId: string }
  | { type: "upload-save"; label: string; pendingId: string }
  | { type: "upload-note"; label: string; pendingId: string }
  | { type: "run-tool"; label: string; pendingId: string; tool: string; option?: string }
  | { type: "tool"; label: string; tool: string };

type ChatPreview = {
  src: string | null;
  title: string;
  detail?: string;
  media?: "image" | "video";
};

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  meta?: string;
  href?: string;
  label?: string;
  actions?: ChatAction[];
  jobId?: string;
  preview?: ChatPreview;
  grab?: {
    status: GrabJob["status"];
    progress: number;
    downloaded_bytes: number | null;
    total_bytes: number | null;
    speed: number | null;
    eta: number | null;
    quality: GrabQuality;
  };
};

type Chat = { id: string; title: string; updatedAt: string; messages: ChatMessage[]; billed?: boolean };

type PickJob = { purpose: "note" | "upload" | "tool"; tool?: string; bill?: boolean };

const CHIPS = ["Show my library", "What notes do I have?", "Grab a link", "Compress an image", "Upload a file"];

function chatKey(userId: string) {
  return `keeply-chats:${userId}`;
}

function storedChats(chats: Chat[]) {
  return chats.slice(0, 40).map((chat) => ({
    ...chat,
    messages: chat.messages.map((message) =>
      message.preview?.src?.startsWith("blob:")
        ? { ...message, preview: { ...message.preview, src: null } }
        : message,
    ),
  }));
}

function loadChats(userId: string): Chat[] {
  try {
    return JSON.parse(localStorage.getItem(chatKey(userId)) || "[]") as Chat[];
  } catch {
    return [];
  }
}

function dashHref(href?: string) {
  if (!href) return href;
  if (href.startsWith("/dashboard") || href.startsWith("http")) return href;
  return `/dashboard${href}`;
}

function pendingGrabUrl(messages: ChatMessage[]) {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const action = messages[index].actions?.find((item) => item.type === "grab");
    if (action?.type === "grab") return action.url;
    const fromText = messages[index].role === "user" ? findUrl(messages[index].text) : undefined;
    if (fromText) return fromText;
  }
  return undefined;
}

function fileLine(file: SavedFile) {
  return `${file.name} · ${file.mimeType || "file"} · ${Math.max(1, Math.round(file.size / 1024))} KB`;
}

function grabPreview(
  probe: Pick<GrabProbe, "title" | "thumbnail" | "uploader" | "duration" | "extractor" | "kind" | "isLive" | "webpageUrl">,
  url?: string,
): ChatPreview {
  const detail = [
    probe.uploader,
    formatDuration(probe.duration),
    probe.kind === "image" ? "Image" : probe.extractor,
    probe.isLive ? "Live right now" : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const link = url || probe.webpageUrl;
  const directVideo = /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(link);
  const directImage = probe.kind === "image" || /\.(png|jpe?g|webp|gif|svg)(\?|#|$)/i.test(link);
  const src = probe.thumbnail || (directVideo || directImage ? link : null);
  return {
    src,
    title: probe.title,
    detail: detail || undefined,
    media: !probe.thumbnail && directVideo ? "video" : !probe.thumbnail && directImage ? "image" : undefined,
  };
}

function filePreview(file: File): ChatPreview | undefined {
  if (file.type.startsWith("image/")) return { src: URL.createObjectURL(file), title: file.name, media: "image" };
  if (file.type.startsWith("video/")) return { src: URL.createObjectURL(file), title: file.name, media: "video" };
  return undefined;
}

export function KeeplyChat({ mode = "dashboard" }: { mode?: "dashboard" | "public" }) {
  const session = useKeeplySession();
  const fileRef = useRef<HTMLInputElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const pickJob = useRef<PickJob>({ purpose: "note" });
  const pendingFiles = useRef(new Map<string, File[]>());
  const handedOff = useRef(new Set<string>());
  const seenActive = useRef(new Set<string>());
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]);
  const [files, setFiles] = useState<SavedFile[]>([]);
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [room, setRoom] = useState({ used: 0, limit: 10, left: 10 });

  const user = session?.user;
  const storageId = user?.id || (mode === "public" ? "guest" : "");
  const plus = session?.quota.plan === "plus";
  const active = chats.find((chat) => chat.id === activeId) ?? null;
  const resolveHref = (href?: string) => (mode === "dashboard" ? dashHref(href) : href);

  useEffect(() => {
    if (!storageId) return;
    const local = loadChats(storageId);
    setChats(local);
    if (user) {
      loadChatsOnServer()
        .then((remote) => {
          const incoming = (remote.chats || []) as Chat[];
          const byId = new Map<string, Chat>();
          for (const chat of [...local, ...incoming]) {
            const prev = byId.get(chat.id);
            if (!prev || Date.parse(chat.updatedAt) >= Date.parse(prev.updatedAt)) byId.set(chat.id, chat);
          }
          const merged = [...byId.values()].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
          setChats(merged);
          localStorage.setItem(chatKey(storageId), JSON.stringify(storedChats(merged)));
          window.dispatchEvent(new Event("keeply-chats"));
          if (local.length) void saveChatsOnServer(storedChats(merged));
        })
        .catch(() => undefined);
    }
    Promise.all([listNotes(), listFiles(), notesRemaining()]).then(([nextNotes, nextFiles, nextRoom]) => {
      setNotes(nextNotes);
      setFiles(nextFiles);
      setRoom(nextRoom);
    });
  }, [storageId, user]);

  useEffect(() => {
    const thread = threadRef.current;
    if (!thread) return;
    thread.scrollTop = thread.scrollHeight;
  }, [active?.messages.length, busy, active?.messages.map((message) => message.text).join("|")]);

  useEffect(() => {
    const openChat = () => {
      const id = sessionStorage.getItem("keeply-open-chat");
      if (id) setActiveId(id);
    };
    const newChat = () => {
      setActiveId(null);
      setDraft("");
    };
    openChat();
    window.addEventListener("keeply-open-chat", openChat);
    window.addEventListener("keeply-new-chat", newChat);
    return () => {
      window.removeEventListener("keeply-open-chat", openChat);
      window.removeEventListener("keeply-new-chat", newChat);
    };
  }, []);

  function persist(next: Chat[]) {
    if (!storageId) return;
    setChats(next);
    const saved = storedChats(next);
    localStorage.setItem(chatKey(storageId), JSON.stringify(saved));
    window.dispatchEvent(new Event("keeply-chats"));
    if (user) void saveChatsOnServer(saved).catch(() => undefined);
  }

  function replaceChat(chat: Chat) {
    if (!storageId) return;
    persist([chat, ...loadChats(storageId).filter((item) => item.id !== chat.id)]);
  }

  function patchMessage(chatId: string, messageId: string, patch: Partial<ChatMessage>) {
    if (!storageId) return;
    const current = loadChats(storageId).find((chat) => chat.id === chatId);
    if (!current) return;
    replaceChat({
      ...current,
      updatedAt: new Date().toISOString(),
      messages: current.messages.map((message) => (message.id === messageId ? { ...message, ...patch } : message)),
    });
  }

  function appendAssistant(chatId: string, message: Omit<ChatMessage, "id" | "role">) {
    if (!storageId) return;
    const current = loadChats(storageId).find((chat) => chat.id === chatId);
    const chat: Chat = {
      id: chatId,
      title: current?.title || "Chat",
      updatedAt: new Date().toISOString(),
      messages: [...(current?.messages ?? []), { id: crypto.randomUUID(), role: "assistant", ...message }],
    };
    setActiveId(chatId);
    replaceChat(chat);
  }

  function openPicker(job: PickJob) {
    pickJob.current = job;
    const input = fileRef.current;
    if (!input) return;
    const tool = DESK_TOOLS.find((item) => item.id === job.tool);
    input.accept = job.purpose === "tool" && tool ? tool.accept : "image/*,video/*,audio/*,application/pdf";
    input.multiple = Boolean(job.purpose === "tool" && tool?.multiple);
    input.click();
  }

  async function refreshLibrary() {
    const [nextNotes, nextFiles, nextRoom] = await Promise.all([listNotes(), listFiles(), notesRemaining()]);
    setNotes(nextNotes);
    setFiles(nextFiles);
    setRoom(nextRoom);
  }

  useEffect(() => {
    if (!storageId || !active) return;
    const watching = active.messages.filter((message) => message.jobId);
    if (!watching.length) return;
    let alive = true;

    async function tick() {
      try {
        const data = await grabJobs();
        if (!alive || !storageId || !activeId) return;
        const current = loadChats(storageId).find((chat) => chat.id === activeId);
        if (!current) return;
        let changed = false;
        const messages = current.messages.map((message) => {
          if (!message.jobId) return message;
          const job = data.jobs.find((item) => item.id === message.jobId);
          if (!job) return message;
          if (isGrabActive(job)) seenActive.current.add(job.id);
          if (job.status === "done" && seenActive.current.has(job.id)) handOffGrab(job, handedOff.current);
          const text = grabStatusText(job);
          const actions: ChatAction[] | undefined = isGrabActive(job)
            ? [{ type: "stop-grab", label: "Stop", jobId: job.id }]
            : undefined;
          const preview = message.preview
            ? { ...message.preview, src: job.thumbnail || message.preview.src, title: job.title || message.preview.title }
            : job.thumbnail || job.title
              ? { src: job.thumbnail, title: job.title || job.url }
              : undefined;
          const grab = grabSnapshot(job);
          if (
            message.text === text &&
            JSON.stringify(message.actions || []) === JSON.stringify(actions || []) &&
            JSON.stringify(message.preview || null) === JSON.stringify(preview || null) &&
            JSON.stringify(message.grab || null) === JSON.stringify(grab)
          ) {
            return message;
          }
          changed = true;
          return { ...message, text, actions, meta: grabQualityLabel(job.quality), preview, grab };
        });
        if (changed) replaceChat({ ...current, messages, updatedAt: new Date().toISOString() });
      } catch {
        /* grabber status stays on the last chat line */
      }
    }

    tick();
    const timer = setInterval(tick, 1000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [storageId, activeId, active?.messages.some((message) => message.jobId)]);

  async function chargeChat() {
    await useChatQuota();
    window.dispatchEvent(new Event("keeply-quota"));
  }

  async function answer(question: string, history: ChatMessage[]): Promise<Omit<ChatMessage, "id" | "role">> {
    let plan = planDesk(question);
    const followQuality = !findUrl(question) ? grabFollowUpQuality(question) : undefined;
    const followUrl = followQuality ? pendingGrabUrl(history) : undefined;
    if (followQuality && followUrl) {
      await grabHealth();
      const probe = await grabProbe(followUrl);
      const job = await grabStart(followUrl, followQuality, probe);
      seenActive.current.add(job.id);
      return {
        text: grabStatusText(job),
        meta: grabQualityLabel(followQuality),
        jobId: job.id,
        preview: grabPreview(probe, followUrl),
        grab: grabSnapshot(job),
        actions: isGrabActive(job) ? [{ type: "stop-grab", label: "Stop", jobId: job.id }] : undefined,
      };
    }

    if (plan.kind === "ask") {
      const nextNotes = notes.length ? notes : await listNotes();
      const result = await askOnServer(
        question,
        nextNotes,
        history.slice(-4).map((message) => ({ role: message.role, text: message.text })),
        true,
      );
      const kind = typeof result.kind === "string" ? result.kind : "ask";
      if (kind === "ask") {
        if (!nextNotes.length) {
          return {
            text: "I can only answer from your notes and from files or videos you uploaded and turned into notes. Upload a file to make a note.",
            actions: [{ type: "pick", label: "Upload", purpose: "note" }],
          };
        }
        return { text: String(result.answer || "I could not answer from your notes.") };
      }
      const tool = DESK_TOOLS.find((item) => item.id === result.tool);
      plan = {
        kind: kind as typeof plan.kind,
        text: String(result.answer || (tool ? `${tool.name} runs in this chat. Choose the file and I will do the work here.` : "")),
        url: (typeof result.url === "string" && result.url) || findUrl(question) || pendingGrabUrl(history),
        tool: tool?.id,
        quality: typeof result.quality === "string" ? (result.quality as typeof plan.quality) : undefined,
        label: tool ? `Choose file${tool.multiple ? "s" : ""}` : kind === "note" ? "Upload" : kind === "upload" ? "Choose a file" : undefined,
        pickNoteFile: kind === "note",
      };
    }

    if (plan.kind === "note") {
      return { text: plan.text, label: plan.label, actions: [{ type: "pick", label: "Upload", purpose: "note" }] };
    }

    if (plan.kind === "upload") {
      if (plan.url) {
        if (looksLikeBlockedPage(plan.url)) {
          return { text: "Page links from social or streaming sites cannot be saved. Upload the file itself, or paste a direct file link you are allowed to keep." };
        }
        await inspectUrl(plan.url);
        const remote = await fetchRemoteFile(plan.url);
        const file = new File([remote.blob], remote.name, { type: remote.blob.type });
        if (!isAllowedFile(file)) return { text: "Choose an image, video, audio file, or PDF." };
        const pendingId = crypto.randomUUID();
        pendingFiles.current.set(pendingId, [file]);
        return {
          text: `${file.name} is ready. Save it to your library, or make a note from it.`,
          actions: [
            { type: "upload-save", label: "Save file", pendingId },
            { type: "upload-note", label: "Make a note", pendingId },
          ],
        };
      }
      return {
        text: plan.text,
        actions: [{ type: "pick", label: "Choose a file", purpose: "upload" }],
      };
    }

    if (plan.kind === "library") {
      const saved = await listFiles();
      setFiles(saved);
      if (!saved.length) return { text: "No files saved yet.", href: "/library", label: "Open library" };
      const actions: ChatAction[] = [];
      for (const file of saved.slice(0, 8)) {
        if (plus) actions.push({ type: "library-save", label: `Save ${file.name}`, fileId: file.id });
        actions.push({ type: "library-note", label: `Note from ${file.name}`, fileId: file.id });
        actions.push({ type: "library-delete", label: `Delete ${file.name}`, fileId: file.id });
      }
      return {
        text: saved.slice(0, 8).map(fileLine).join("\n"),
        href: "/library",
        label: "Open library",
        actions,
      };
    }

    if (plan.kind === "notes") {
      const nextNotes = await listNotes();
      const nextRoom = await notesRemaining();
      setNotes(nextNotes);
      setRoom(nextRoom);
      if (!nextNotes.length) {
        return {
          text: "No notes yet.",
          meta: `${nextRoom.used}/${nextRoom.limit} notes used`,
          actions: [{ type: "pick", label: "Upload", purpose: "note" }],
        };
      }
      return {
        text: nextNotes.slice(0, 8).map((note) => `${note.title} · ${note.sourceName}`).join("\n"),
        meta: `${nextRoom.used}/${nextRoom.limit} notes used`,
        href: "/notes",
        label: "Open notes",
        actions: nextNotes.slice(0, 8).flatMap((note) => [
          { type: "open" as const, label: `Open ${note.title}`, href: `/notes/${note.id}` },
          { type: "note-delete" as const, label: `Delete ${note.title}`, noteId: note.id },
        ]),
      };
    }

    if (plan.kind === "tool" && plan.tool) {
      const tool = DESK_TOOLS.find((item) => item.id === plan.tool);
      return {
        text: plan.text,
        actions: [{ type: "pick", label: plan.label || "Choose a file", purpose: "tool", tool: plan.tool }],
        meta: tool?.name,
      };
    }

    if (plan.kind === "notes-pdf") {
      const nextNotes = await listNotes();
      await notesToPdf(nextNotes);
      return { text: `Saved a PDF of ${Math.min(nextNotes.length, 20)} notes.` };
    }

    if (plan.kind === "prompt") {
      const nextNotes = notes.length ? notes : await listNotes();
      return { text: videoPromptFromNotes(nextNotes) };
    }

    if (plan.kind === "tools") {
      return {
        text: plan.text,
        actions: DESK_TOOLS.map((tool) => ({ type: "tool" as const, label: tool.name, tool: tool.id })),
      };
    }

    if (plan.kind === "grab") {
      if (!plan.url) return { text: plan.text };
      await grabHealth();
      const probe = await grabProbe(plan.url);
      const choices = grabChoices(probe.kind, plan.quality);
      if (plan.quality) {
        const job = await grabStart(plan.url, plan.quality, probe);
        seenActive.current.add(job.id);
        return {
          text: grabStatusText(job),
          meta: grabQualityLabel(plan.quality),
          jobId: job.id,
          preview: grabPreview(probe, plan.url),
          grab: grabSnapshot(job),
          actions: isGrabActive(job) ? [{ type: "stop-grab", label: "Stop", jobId: job.id }] : undefined,
        };
      }
      return {
        text: "Pick a format and I will save it on this device.",
        preview: grabPreview(probe, plan.url),
        actions: choices.map((quality) => ({
          type: "grab" as const,
          label: grabQualityLabel(quality),
          url: plan.url!,
          quality,
        })),
      };
    }

    return { text: plan.text || "Tell me what to do, or ask about your notes." };
  }

  async function send(text: string) {
    const question = text.trim();
    if (!question || busy || !storageId) return;
    setBusy(true);
    setDraft("");
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: "user", text: question };
    const chatId = active?.id ?? crypto.randomUUID();
    const base: Chat = active ?? { id: chatId, title: question.slice(0, 48), updatedAt: new Date().toISOString(), messages: [] };
    const withUser = { ...base, messages: [...base.messages, userMessage], updatedAt: new Date().toISOString() };
    setActiveId(chatId);
    persist([withUser, ...chats.filter((chat) => chat.id !== chatId)]);
    try {
      const followUp = Boolean(grabFollowUpQuality(question) && pendingGrabUrl(withUser.messages));
      const grabMessage = planDesk(question).kind === "grab" || followUp;
      let billed = Boolean(base.billed);
      if (!grabMessage && !billed) {
        await chargeChat();
        billed = true;
      }
      const billedChat = { ...withUser, billed };
      persist([billedChat, ...chats.filter((chat) => chat.id !== chatId)]);
      const reply = await answer(question, billedChat.messages);
      const assistant: ChatMessage = { id: crypto.randomUUID(), role: "assistant", ...reply };
      const done = { ...billedChat, messages: [...billedChat.messages, assistant] };
      persist([done, ...loadChats(storageId).filter((chat) => chat.id !== chatId)]);
      if (planDesk(question).pickNoteFile) openPicker({ purpose: "note" });
    } catch (err) {
      const assistant: ChatMessage = {
        id: crypto.randomUUID(),
        role: "assistant",
        text: err instanceof Error ? err.message : "Ask failed.",
      };
      const saved = loadChats(storageId).find((chat) => chat.id === chatId);
      persist([{ ...withUser, billed: saved?.billed, messages: [...withUser.messages, assistant] }, ...loadChats(storageId).filter((chat) => chat.id !== chatId)]);
    } finally {
      setBusy(false);
    }
  }

  async function onAction(action: ChatAction) {
    if (!storageId || !active) return;
    const chatId = active.id;
    try {
      if (action.type === "pick") {
        openPicker({ purpose: action.purpose, tool: action.tool });
        return;
      }
      if (action.type === "tool") {
        const tool = DESK_TOOLS.find((item) => item.id === action.tool);
        appendAssistant(chatId, {
          text: `${tool?.name || "This tool"} runs in this chat. Choose the file${tool?.multiple ? "s" : ""} and I will do the work here.`,
          actions: [{ type: "pick", label: `Choose file${tool?.multiple ? "s" : ""}`, purpose: "tool", tool: action.tool }],
        });
        openPicker({ purpose: "tool", tool: action.tool });
        return;
      }
      if (action.type === "grab") {
        setBusy(true);
        const job = await grabStart(action.url, action.quality);
        seenActive.current.add(job.id);
        const preview =
          active.messages.find((message) => message.actions?.some((item) => item.type === "grab" && item.url === action.url))
            ?.preview || (job.thumbnail || job.title ? { src: job.thumbnail, title: job.title || action.url } : undefined);
        appendAssistant(chatId, {
          text: grabStatusText(job),
          meta: grabQualityLabel(action.quality),
          jobId: job.id,
          preview,
          grab: grabSnapshot(job),
          actions: isGrabActive(job) ? [{ type: "stop-grab", label: "Stop", jobId: job.id }] : undefined,
        });
        return;
      }
      if (action.type === "stop-grab") {
        await grabCancel(action.jobId);
        const message = active.messages.find((item) => item.jobId === action.jobId);
        if (message) {
          patchMessage(chatId, message.id, {
            text: "Grab stopped.",
            actions: undefined,
            grab: message.grab ? { ...message.grab, status: "cancelled" } : undefined,
          });
        }
        return;
      }
      if (action.type === "library-save") {
        const file = await getFile(action.fileId);
        if (!file) throw new Error("That file is not in the library.");
        downloadBlob(file.blob, file.name);
        appendAssistant(chatId, { text: `Saved ${file.name} on this device.` });
        return;
      }
      if (action.type === "library-delete") {
        await deleteFile(action.fileId);
        await refreshLibrary();
        appendAssistant(chatId, { text: "Removed that file from the library." });
        return;
      }
      if (action.type === "library-note") {
        setBusy(true);
        const made = await createNoteFromSavedFile(action.fileId);
        await refreshLibrary();
        window.dispatchEvent(new Event("keeply-quota"));
        appendAssistant(chatId, {
          text: `Note ready: ${made.note.title}\n${made.note.summary}`,
          href: `/notes/${made.note.id}`,
          label: "Open note",
        });
        return;
      }
      if (action.type === "note-delete") {
        await deleteNote(action.noteId);
        await refreshLibrary();
        appendAssistant(chatId, { text: "Removed that note." });
        return;
      }
      if (action.type === "upload-save") {
        const file = pendingFiles.current.get(action.pendingId)?.[0];
        if (!file) throw new Error("Choose the file again.");
        await persistBlob(file, file.name);
        await refreshLibrary();
        appendAssistant(chatId, { text: `Saved ${file.name} in your library.` });
        return;
      }
      if (action.type === "upload-note") {
        const file = pendingFiles.current.get(action.pendingId)?.[0];
        if (!file) throw new Error("Choose the file again.");
        setBusy(true);
        const made = await createNoteFromFile(file);
        await refreshLibrary();
        window.dispatchEvent(new Event("keeply-quota"));
        appendAssistant(chatId, {
          text: `Note ready: ${made.note.title}\n${made.note.summary}`,
          href: `/notes/${made.note.id}`,
          label: "Open note",
        });
        return;
      }
      if (action.type === "run-tool") {
        const chosen = pendingFiles.current.get(action.pendingId);
        if (!chosen?.length) throw new Error("Choose the file again.");
        setBusy(true);
        const info = await runDeskTool(action.tool, chosen, action.option);
        appendAssistant(chatId, { text: info || "Done. Check your downloads." });
      }
    } catch (err) {
      appendAssistant(chatId, { text: err instanceof Error ? err.message : "That action failed." });
    } finally {
      setBusy(false);
    }
  }

  async function onPicked(list: FileList | null) {
    const chosen = Array.from(list || []);
    if (fileRef.current) fileRef.current.value = "";
    if (!chosen.length || !storageId) return;
    const job = pickJob.current;
    const chatId = active?.id ?? crypto.randomUUID();
    setActiveId(chatId);
    if (job.bill && !active?.billed) {
      try {
        await chargeChat();
      } catch (err) {
        appendAssistant(chatId, { text: err instanceof Error ? err.message : "Chat limit reached." });
        return;
      }
    }

    if (job.purpose === "note") {
      const file = chosen[0];
      if (!isAllowedFile(file)) return;
      setBusy(true);
      try {
        const made = await createNoteFromFile(file);
        await refreshLibrary();
        appendAssistant(chatId, {
          text: `Note ready: ${made.note.title}\n${made.note.summary}`,
          href: `/notes/${made.note.id}`,
          label: "Open note",
        });
        window.dispatchEvent(new Event("keeply-quota"));
      } catch (err) {
        appendAssistant(chatId, { text: err instanceof Error ? err.message : "Could not make that note." });
      } finally {
        setBusy(false);
      }
      return;
    }

    if (job.purpose === "upload") {
      const file = chosen[0];
      if (!storageId) return;
      const current = loadChats(storageId).find((chat) => chat.id === chatId);
      const userMessage: ChatMessage = { id: crypto.randomUUID(), role: "user", text: `Attached ${file.name}` };
      const chat: Chat = {
        id: chatId,
        title: current?.title || file.name.slice(0, 48),
        updatedAt: new Date().toISOString(),
        messages: [...(current?.messages ?? []), userMessage],
        billed: current?.billed || Boolean(job.bill),
      };
      replaceChat(chat);
      if (!isAllowedFile(file)) {
        appendAssistant(chatId, { text: "Choose an image, video, audio file, or PDF." });
        return;
      }
      const pendingId = crypto.randomUUID();
      pendingFiles.current.set(pendingId, [file]);
      appendAssistant(chatId, {
        text: `${file.name} is ready. Save it to your library, or make a note from it.`,
        preview: filePreview(file),
        actions: [
          { type: "upload-save", label: "Save file", pendingId },
          { type: "upload-note", label: "Make a note", pendingId },
        ],
      });
      return;
    }

    const tool = findDeskTool(job.tool || "") || DESK_TOOLS.find((item) => item.id === job.tool);
    if (!tool) return;
    const pendingId = crypto.randomUUID();
    pendingFiles.current.set(pendingId, chosen);
    const names = chosen.map((file) => file.name).join(", ");
    if (tool.id === "convert" || tool.id === "svg-image") {
      appendAssistant(chatId, {
        text: `${names}\nPick a format.`,
        actions: tool.id === "svg-image"
          ? [
              { type: "run-tool", label: "PNG", pendingId, tool: tool.id, option: "image/png" },
              { type: "run-tool", label: "JPG", pendingId, tool: tool.id, option: "image/jpeg" },
            ]
          : [
              { type: "run-tool", label: "JPG", pendingId, tool: tool.id, option: "image/jpeg" },
              { type: "run-tool", label: "PNG", pendingId, tool: tool.id, option: "image/png" },
              { type: "run-tool", label: "WebP", pendingId, tool: tool.id, option: "image/webp" },
            ],
      });
      return;
    }
    if (tool.id === "compress") {
      appendAssistant(chatId, {
        text: `${names}\nPick a quality.`,
        actions: [
          { type: "run-tool", label: "50%", pendingId, tool: tool.id, option: "0.5" },
          { type: "run-tool", label: "70%", pendingId, tool: tool.id, option: "0.7" },
          { type: "run-tool", label: "90%", pendingId, tool: tool.id, option: "0.9" },
        ],
      });
      return;
    }
    if (tool.id === "resize") {
      appendAssistant(chatId, {
        text: `${names}\nPick a size.`,
        actions: [
          { type: "run-tool", label: "720", pendingId, tool: tool.id, option: "720" },
          { type: "run-tool", label: "1080", pendingId, tool: tool.id, option: "1080" },
          { type: "run-tool", label: "1920", pendingId, tool: tool.id, option: "1920" },
        ],
      });
      return;
    }
    setBusy(true);
    try {
      const info = await runDeskTool(tool.id, chosen);
      appendAssistant(chatId, { text: info ? `${names}\n${info}` : `${names}\nDone. Check your downloads.` });
    } catch (err) {
      appendAssistant(chatId, { text: err instanceof Error ? err.message : "Tool failed." });
    } finally {
      setBusy(false);
    }
  }

  if (mode === "dashboard" && (!session || !user)) return null;

  return (
    <div className={`dash-stage ${active ? "chat" : ""}`}>
      {!active ? (
        <>
          <div className="dash-logo">Keeply</div>
          <h1>What would you like to know?</h1>
          <p className="lead muted">Ask about your notes, or tell Keeply to grab, upload, save, or run a tool.</p>
        </>
      ) : (
        <div className="dash-thread" ref={threadRef}>
          {active.messages.map((message) => (
            <div className={`dash-msg ${message.role}`} key={message.id}>
              {message.role === "assistant" ? (
                <div className="dash-ai-brand">
                  <span className="dash-ai-mark" aria-hidden="true">K</span>
                  <span>Keeply</span>
                </div>
              ) : null}
              {message.preview ? (
                <div className="dash-preview">
                  {message.preview.src && message.preview.media === "video" ? (
                    <video className="dash-preview-media" src={message.preview.src} controls playsInline />
                  ) : message.preview.src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="dash-preview-media" src={message.preview.src} alt="" referrerPolicy="no-referrer" />
                  ) : (
                    <div className="dash-preview-media" />
                  )}
                  <div>
                    <strong>{message.preview.title}</strong>
                    {message.preview.detail ? <p>{message.preview.detail}</p> : null}
                  </div>
                </div>
              ) : null}
              {message.grab && message.grab.status !== "done" && message.grab.status !== "error" && message.grab.status !== "cancelled" ? (
                <div className="dash-grab">
                  <div className="grab-progress">
                    <div className="grab-bar" aria-hidden="true">
                      <span style={{ width: `${grabPercent(message.grab)}%` }} />
                    </div>
                    <strong>{grabPercent(message.grab)}%</strong>
                  </div>
                  <p className="grab-facts">
                    <span>{grabQualityLabel(message.grab.quality)}</span>
                    <span>{grabFacts(message.grab)}</span>
                  </p>
                  <span className="grab-chip" data-state={message.grab.status}>
                    {GRAB_STATUS_TEXT[message.grab.status]}
                  </span>
                </div>
              ) : (
                <p>{message.text}</p>
              )}
              {message.meta && !message.grab ? <span className="dash-meta">{message.meta}</span> : null}
              {message.href && message.label ? <Link href={resolveHref(message.href) || (mode === "dashboard" ? "/dashboard" : "/ask")}>{message.label}</Link> : null}
              {message.actions?.length ? (
                <div className="dash-actions">
                  {message.actions.map((action) =>
                    action.type === "open" ? (
                      <Link key={action.label} href={resolveHref(action.href) || (mode === "dashboard" ? "/dashboard" : "/ask")}>
                        {action.label}
                      </Link>
                    ) : (
                      <button type="button" key={`${action.type}-${action.label}`} onClick={() => onAction(action)} disabled={busy}>
                        {action.label}
                      </button>
                    ),
                  )}
                </div>
              ) : null}
              {(message.label === "Upload" || message.label === "Choose a file") && !message.actions?.length ? (
                <button type="button" onClick={() => openPicker({ purpose: "note" })}>
                  Upload
                </button>
              ) : null}
            </div>
          ))}
          {busy ? (
            <div className="dash-msg assistant">
              <div className="dash-ai-brand">
                <span className="dash-ai-mark" aria-hidden="true">K</span>
                <span>Keeply</span>
              </div>
              <p>Thinking...</p>
            </div>
          ) : null}
        </div>
      )}
      <form
        className="dash-ask"
        onSubmit={(event) => {
          event.preventDefault();
          send(draft);
        }}
      >
        <button
          className="dash-attach"
          type="button"
          disabled={busy}
          aria-label="Attach a video or file"
          onClick={() => openPicker({ purpose: "upload", bill: true })}
        >
          <Paperclip size={18} />
        </button>
        <textarea
          rows={1}
          value={draft}
          placeholder={active ? "Write a message..." : "Ask about your notes, or tell Keeply what to do"}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send(draft);
            }
          }}
        />
        <button className="dash-send" type="submit" disabled={busy || !draft.trim()} aria-label="Send">
          <Send size={18} />
        </button>
      </form>
      {!active ? (
        <div className="dash-chips">
          {CHIPS.map((chip) => (
            <button type="button" key={chip} onClick={() => send(chip)}>
              {chip}
            </button>
          ))}
        </div>
      ) : null}
      <input ref={fileRef} type="file" hidden accept="image/*,video/*,audio/*,application/pdf" onChange={(e) => onPicked(e.target.files)} />
    </div>
  );
}
