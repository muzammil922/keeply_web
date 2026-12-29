import {
  downloadGrabFile,
  formatBytes,
  formatEta,
  grabQualityLabel,
  isGrabActive,
  type GrabJob,
  type GrabQuality,
} from "@/shared/grab";
import {
  blurImage,
  compressImage,
  convertImage,
  cropSquare,
  flipImage,
  grayscaleImage,
  imageInfo,
  imageToSvg,
  imagesToPdf,
  invertImage,
  mergePdfs,
  pdfPageCount,
  pdfToImages,
  pdfToSvg,
  removeBackground,
  resizeImage,
  rotateImage,
  rotatePdf,
  splitPdf,
  svgToImage,
  watermarkImage,
} from "@/shared/tools";
import { downloadBlob } from "@/shared/files";
import type { Note } from "@/shared/types";
import { PDFDocument, StandardFonts } from "pdf-lib";

export function grabChoices(kind: string, quality?: GrabQuality) {
  if (quality) return [quality];
  if (kind === "image") return ["image", "thumbnail"] as GrabQuality[];
  return ["best", "1080", "720", "480", "audio", "thumbnail"] as GrabQuality[];
}

export const GRAB_STATUS_TEXT: Record<GrabJob["status"], string> = {
  queued: "Queued",
  probing: "Reading link",
  downloading: "Downloading",
  processing: "Finishing file",
  saving: "Saving",
  done: "Ready",
  error: "Failed",
  cancelled: "Cancelled",
};

export function grabPercent(job: Pick<GrabJob, "progress">) {
  return Math.max(0, Math.min(100, Math.round((job.progress || 0) * 100)));
}

export function grabFacts(job: Pick<GrabJob, "status" | "downloaded_bytes" | "total_bytes" | "speed" | "eta">) {
  const facts = [
    job.downloaded_bytes || job.total_bytes
      ? `${formatBytes(job.downloaded_bytes)} / ${formatBytes(job.total_bytes)}`
      : `${GRAB_STATUS_TEXT[job.status]}...`,
    job.speed ? `${formatBytes(job.speed)}/s` : null,
    formatEta(job.eta),
  ];
  return facts.filter(Boolean).join(" · ");
}

export function grabSnapshot(job: GrabJob) {
  return {
    status: job.status,
    progress: job.progress,
    downloaded_bytes: job.downloaded_bytes,
    total_bytes: job.total_bytes,
    speed: job.speed,
    eta: job.eta,
    quality: job.quality,
  };
}

export function grabStatusText(job: GrabJob) {
  if (isGrabActive(job)) {
    const eta = formatEta(job.eta);
    return `${job.title || "Grab"} · ${grabQualityLabel(job.quality)} · ${grabPercent(job)}%${eta ? ` · ${eta}` : ""}`;
  }
  if (job.status === "done") {
    const name = job.files[0]?.name || job.title || "file";
    return `Saved ${name} on this device.`;
  }
  if (job.status === "cancelled") return "Grab stopped.";
  return job.error || "Could not grab that link.";
}

export function handOffGrab(job: GrabJob, handed: Set<string>) {
  if (job.status !== "done") return;
  for (const file of job.files) {
    const key = `${job.id}:${file.name}`;
    if (handed.has(key)) continue;
    handed.add(key);
    downloadGrabFile(file);
  }
}

export async function runDeskTool(tool: string, files: File[], option?: string) {
  if (!files.length) throw new Error("Choose a file first.");
  if (tool === "jpg-pdf") await imagesToPdf(files);
  else if (tool === "pdf-jpg") await pdfToImages(files[0]);
  else if (tool === "convert") {
    const format = option === "image/png" || option === "image/webp" ? option : "image/jpeg";
    await convertImage(files[0], format);
  } else if (tool === "compress") await compressImage(files[0], Number(option || 0.7));
  else if (tool === "resize") {
    const size = Number(option || 1080);
    await resizeImage(files[0], size, size);
  } else if (tool === "bg") await removeBackground(files[0]);
  else if (tool === "merge") await mergePdfs(files);
  else if (tool === "split") await splitPdf(files[0]);
  else if (tool === "rotate") await rotateImage(files[0], 90);
  else if (tool === "flip") await flipImage(files[0], "horizontal");
  else if (tool === "grayscale") await grayscaleImage(files[0]);
  else if (tool === "crop") await cropSquare(files[0]);
  else if (tool === "watermark") await watermarkImage(files[0], "Keeply");
  else if (tool === "rotate-pdf") await rotatePdf(files[0]);
  else if (tool === "pdf-svg") await pdfToSvg(files[0]);
  else if (tool === "image-svg") await imageToSvg(files[0]);
  else if (tool === "svg-image") await svgToImage(files[0], option === "image/jpeg" ? "image/jpeg" : "image/png");
  else if (tool === "invert") await invertImage(files[0]);
  else if (tool === "blur") await blurImage(files[0]);
  else if (tool === "image-info") return imageInfo(files[0]);
  else if (tool === "pdf-pages") return pdfPageCount(files[0]);
  else throw new Error("Unknown tool.");
}

export async function notesToPdf(notes: Note[]) {
  if (!notes.length) throw new Error("No notes yet.");
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  for (const note of notes.slice(0, 20)) {
    const page = pdf.addPage([612, 792]);
    const lines = [note.title, note.sourceName, note.summary, ...(note.bullets || [])].join("\n").slice(0, 1800);
    page.drawText(note.title.slice(0, 70), { x: 48, y: 740, size: 16, font: bold });
    let y = 710;
    for (const line of lines.split("\n")) {
      const chunk = line.slice(0, 90);
      if (y < 48) break;
      page.drawText(chunk, { x: 48, y, size: 11, font });
      y -= 16;
    }
  }
  const bytes = await pdf.save();
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  downloadBlob(new Blob([copy], { type: "application/pdf" }), "keeply-notes.pdf");
}

export function videoPromptFromNotes(notes: Note[]) {
  if (!notes.length) return "Make a note from a video you own first. Then I can write a prompt from it.";
  const note = notes[0];
  return `Write a short video prompt from this note.\nTitle: ${note.title}\nScene: ${note.summary}\nKeep the prompt under 80 words and use only what this note says.`;
}
