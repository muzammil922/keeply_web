import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { downloadBlob } from "./files";
import { compressImage, previewPdf, removeBackground, resizeImage } from "./tools";

export type ToolValues = Record<string, string>;

export type ToolOutput = {
  blob?: Blob;
  name?: string;
  text?: string;
  preview?: string;
};

const OLD = new Set([
  "jpg-pdf", "pdf-jpg", "merge", "split", "rotate-pdf", "text-pdf", "pdf-svg", "pdf-pages",
  "convert", "compress", "resize", "bg", "rotate", "flip", "grayscale", "crop", "watermark",
  "image-info", "image-svg", "svg-image", "invert", "blur",
  "words", "case", "password", "qr", "units", "age", "percent", "tip", "bmi", "days",
  "json", "base64", "slug", "clean", "color",
]);

export function isLegacyTool(id: string) {
  return OLD.has(id);
}

function pdfBlob(bytes: Uint8Array) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy], { type: "application/pdf" });
}

async function pdfjsLib() {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "https://unpkg.com/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs";
  return pdfjs;
}

async function openPdf(file: Blob) {
  const pdfjs = await pdfjsLib();
  return pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
}

export async function extractPdfText(file: Blob) {
  const doc = await openPdf(file);
  const pages = Math.min(doc.numPages, 40);
  const chunks: string[] = [];
  for (let i = 1; i <= pages; i += 1) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const line = content.items.map((item) => ("str" in item ? item.str : "")).join(" ").replace(/\s+/g, " ").trim();
    if (line) chunks.push(line);
  }
  return chunks.join("\n\n");
}

async function pdfRows(file: File) {
  const doc = await openPdf(file);
  const rows: string[][] = [];
  const pages = Math.min(doc.numPages, 20);
  for (let i = 1; i <= pages; i += 1) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    const lines = new Map<number, { x: number; text: string }[]>();
    for (const item of content.items) {
      if (!("str" in item) || !item.str.trim()) continue;
      const y = Math.round(item.transform[5] / 4) * 4;
      const list = lines.get(y) || [];
      list.push({ x: item.transform[4], text: item.str.trim() });
      lines.set(y, list);
    }
    [...lines.entries()]
      .sort((a, b) => b[0] - a[0])
      .forEach(([, cells]) => {
        rows.push(cells.sort((a, b) => a.x - b.x).map((cell) => cell.text));
      });
  }
  return rows.length ? rows : [["No text found in this PDF"]];
}

async function sheetRows(file: File) {
  const XLSX = await import("xlsx");
  const book = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheet = book.Sheets[book.SheetNames[0]];
  if (!sheet) throw new Error("This Excel file has no sheet.");
  const rows = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(sheet, { header: 1, raw: false });
  return rows.map((row) => row.map((cell) => String(cell ?? "")));
}

async function rowsToExcel(rows: string[][], name: string) {
  const XLSX = await import("xlsx");
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet(rows), "Sheet1");
  const bytes = XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer;
  const blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  downloadBlob(blob, name);
  return { blob, name, text: rows.slice(0, 12).map((row) => row.join(" | ")).join("\n") };
}

async function rowsToCanvas(rows: string[][]) {
  const cols = Math.max(1, ...rows.map((row) => row.length));
  const cellW = 140;
  const cellH = 32;
  const canvas = document.createElement("canvas");
  canvas.width = Math.min(1600, cols * cellW + 24);
  canvas.height = Math.min(2000, Math.max(1, rows.length) * cellH + 24);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not draw that sheet.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = "14px sans-serif";
  rows.slice(0, 60).forEach((row, y) => {
    row.slice(0, 12).forEach((cell, x) => {
      ctx.strokeStyle = "#e7c9d1";
      ctx.strokeRect(12 + x * cellW, 12 + y * cellH, cellW, cellH);
      ctx.fillStyle = "#3b1020";
      ctx.fillText(cell.slice(0, 16), 18 + x * cellW, 33 + y * cellH);
    });
  });
  return canvas;
}

async function canvasBlob(canvas: HTMLCanvasElement, type: string, name: string) {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.92));
  if (!blob) throw new Error("Could not save that file.");
  downloadBlob(blob, name);
  return { blob, name, preview: URL.createObjectURL(blob) };
}

async function zipFiles(files: { name: string; blob: Blob }[], zipName: string) {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  files.forEach((file) => zip.file(file.name, file.blob));
  const blob = await zip.generateAsync({ type: "blob" });
  downloadBlob(blob, zipName);
  return { blob, name: zipName, text: `${files.length} files saved in ${zipName}` };
}

async function ocrText(file: Blob) {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng");
  try {
    const result = await worker.recognize(file);
    return result.data.text.trim();
  } finally {
    await worker.terminate();
  }
}

function textLinesToRows(text: string) {
  return text
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => (line.includes("\t") ? line.split("\t") : line.split(/\s{2,}|,\s*/)));
}

async function makeDocx(text: string, name: string) {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  const paragraphs = text.split(/\n+/).map((line) => `<w:p><w:r><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`).join("");
  zip.file("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
  zip.file("_rels/.rels", `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`);
  zip.file("word/document.xml", `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphs || "<w:p/>"}</w:body></w:document>`);
  const blob = await zip.generateAsync({ type: "blob" });
  const file = new Blob([blob], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
  downloadBlob(file, name);
  return { blob: file, name, text: text.slice(0, 1200) };
}

function escapeXml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

async function wordText(file: File) {
  const mammoth = await import("mammoth");
  const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return result.value.trim();
}

async function textPdf(text: string, name: string) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const lines = text.split(/\n/).flatMap((line) => line.match(/.{1,88}/g) || [""]);
  let page = pdf.addPage([612, 792]);
  let y = 740;
  for (const line of lines.slice(0, 400)) {
    if (y < 48) {
      page = pdf.addPage([612, 792]);
      y = 740;
    }
    page.drawText(line.slice(0, 90), { x: 48, y, size: 12, font });
    y -= 16;
  }
  const blob = pdfBlob(await pdf.save());
  downloadBlob(blob, name);
  return { blob, name, preview: await previewPdf(blob) };
}

async function drawBitmap(file: Blob) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not read that image.");
  ctx.drawImage(bitmap, 0, 0);
  return { canvas, ctx, bitmap };
}

async function loadMedia(file: File, kind: "video" | "audio") {
  const el = document.createElement(kind);
  el.src = URL.createObjectURL(file);
  el.preload = "auto";
  await new Promise<void>((resolve, reject) => {
    el.onloadedmetadata = () => resolve();
    el.onerror = () => reject(new Error("Could not read that media file."));
  });
  return el;
}

async function recordStream(stream: MediaStream, ms: number, type: string) {
  const mime = MediaRecorder.isTypeSupported(type) ? type : "";
  const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size) chunks.push(event.data);
  };
  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType || type }));
  });
  recorder.start();
  await new Promise((resolve) => setTimeout(resolve, ms));
  recorder.stop();
  stream.getTracks().forEach((track) => track.stop());
  return done;
}

async function playAndCapture(file: File, start: number, end: number, mute: boolean, speed: number) {
  const video = await loadMedia(file, "video") as HTMLVideoElement;
  video.muted = mute;
  video.playbackRate = speed;
  video.currentTime = Math.max(0, start);
  await video.play();
  const stream = (video as HTMLVideoElement & { captureStream: () => MediaStream }).captureStream();
  if (mute) stream.getAudioTracks().forEach((track) => track.stop());
  const duration = Math.max(0.4, (Math.min(end || video.duration, video.duration) - start) / speed);
  const blob = await recordStream(stream, duration * 1000, "video/webm");
  video.pause();
  URL.revokeObjectURL(video.src);
  return blob;
}

async function decodeAudio(file: File) {
  const ctx = new AudioContext();
  const buffer = await ctx.decodeAudioData(await file.arrayBuffer());
  await ctx.close();
  return buffer;
}

function encodeWav(buffer: AudioBuffer) {
  const channels = buffer.numberOfChannels;
  const length = buffer.length * channels * 2 + 44;
  const view = new DataView(new ArrayBuffer(length));
  const write = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  write(0, "RIFF");
  view.setUint32(4, length - 8, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, length - 44, true);
  let offset = 44;
  for (let i = 0; i < buffer.length; i += 1) {
    for (let channel = 0; channel < channels; channel += 1) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(channel)[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([view], { type: "audio/wav" });
}

async function encodeMp3(buffer: AudioBuffer) {
  const lame = await import("lamejs");
  const Mp3Encoder = lame.Mp3Encoder || lame.default?.Mp3Encoder;
  if (!Mp3Encoder) throw new Error("MP3 encoder is not available.");
  const encoder = new Mp3Encoder(1, buffer.sampleRate, 128);
  const samples = buffer.getChannelData(0);
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i += 1) pcm[i] = Math.max(-1, Math.min(1, samples[i])) * 0x7fff;
  const parts: BlobPart[] = [];
  for (let i = 0; i < pcm.length; i += 1152) {
    const chunk = encoder.encodeBuffer(pcm.subarray(i, i + 1152));
    if (chunk.length) parts.push(new Uint8Array(chunk));
  }
  const end = encoder.flush();
  if (end.length) parts.push(new Uint8Array(end));
  return new Blob(parts, { type: "audio/mpeg" });
}

function sliceBuffer(buffer: AudioBuffer, start: number, end: number) {
  const from = Math.max(0, Math.floor(start * buffer.sampleRate));
  const to = Math.min(buffer.length, Math.floor((end || buffer.duration) * buffer.sampleRate));
  const next = new AudioBuffer({ length: Math.max(1, to - from), numberOfChannels: buffer.numberOfChannels, sampleRate: buffer.sampleRate });
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    next.copyToChannel(buffer.getChannelData(channel).slice(from, to), channel);
  }
  return next;
}

async function askAi(task: string, text: string) {
  const response = await fetch("/api/tool-ai", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ task, text: text.slice(0, 6000) }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "AI tool failed.");
  return String(data.answer || "");
}

function num(values: ToolValues, key: string, fallback = 0) {
  const value = Number(values[key]);
  return Number.isFinite(value) ? value : fallback;
}

function emiOf(amount: number, yearly: number, months: number) {
  const rate = yearly / 12 / 100;
  if (!rate) return amount / Math.max(1, months);
  const pow = (1 + rate) ** months;
  return (amount * rate * pow) / (pow - 1);
}

function jsonToTs(value: unknown, name = "Root"): string {
  if (Array.isArray(value)) return `type ${name} = ${value.length ? jsonToTs(value[0], "Item").replace(/^type Item = /, "") : "unknown"}[];`;
  if (value && typeof value === "object") {
    const lines = Object.entries(value as Record<string, unknown>).map(([key, item]) => `  ${key}: ${tsType(item)};`);
    return `type ${name} = {\n${lines.join("\n")}\n};`;
  }
  return `type ${name} = ${tsType(value)};`;
}

function tsType(value: unknown): string {
  if (Array.isArray(value)) return `${value.length ? tsType(value[0]) : "unknown"}[]`;
  if (value && typeof value === "object") {
    return `{ ${Object.entries(value as Record<string, unknown>).map(([key, item]) => `${key}: ${tsType(item)}`).join("; ")} }`;
  }
  if (value === null) return "null";
  return typeof value;
}

function parseCsv(text: string) {
  return text.trim().split(/\n/).map((line) => line.split(",").map((cell) => cell.trim()));
}

function toCsv(rows: string[][]) {
  return rows.map((row) => row.map((cell) => (/[",\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell)).join(",")).join("\n");
}

function safeMath(expr: string) {
  if (!/^[\d+\-*/%^().,\s a-z]+$/i.test(expr)) throw new Error("Use numbers and math signs only.");
  const prepared = expr
    .replace(/\^/g, "**")
    .replace(/\bsqrt\b/gi, "Math.sqrt")
    .replace(/\bsin\b/gi, "Math.sin")
    .replace(/\bcos\b/gi, "Math.cos")
    .replace(/\btan\b/gi, "Math.tan")
    .replace(/\blog\b/gi, "Math.log10")
    .replace(/\bpi\b/gi, "Math.PI");
  const value = Function(`"use strict"; return (${prepared});`)();
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error("Could not calculate that expression.");
  return String(value);
}

function pageList(value: string, total: number) {
  return [...new Set(value.split(/[,\s]+/).map((item) => Number(item)).filter((item) => item >= 1 && item <= total))];
}

async function renderPage(file: File, index: number, scale = 1.2) {
  const doc = await openPdf(file);
  const page = await doc.getPage(index);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({ canvasContext: canvas.getContext("2d")!, viewport }).promise;
  return canvas;
}

export async function previewSheet(file: File) {
  const rows = await sheetRows(file);
  return rows.slice(0, 10).map((row) => row.join(" | ")).join("\n") || file.name;
}

export async function runNewTool(id: string, files: File[], values: ToolValues, plus: boolean): Promise<ToolOutput> {
  if (id.startsWith("ai-") && !plus) throw new Error("AI tools need Plus.");
  const file = files[0];

  if (id === "image-excel") {
    const text = await ocrText(file);
    if (!text) throw new Error("No text found in that image.");
    return rowsToExcel(textLinesToRows(text), "keeply-image.xlsx");
  }
  if (id === "pdf-excel") return rowsToExcel(await pdfRows(file), "keeply-pdf.xlsx");
  if (id === "excel-pdf") {
    const rows = await sheetRows(file);
    return textPdf(rows.map((row) => row.join("   ")).join("\n"), "keeply-excel.pdf");
  }
  if (id === "excel-image") {
    const canvas = await rowsToCanvas(await sheetRows(file));
    return canvasBlob(canvas, "image/png", "keeply-excel.png");
  }
  if (id === "pdf-text") return { text: (await extractPdfText(file)) || "No text found in this PDF." };
  if (id === "pdf-word") return makeDocx((await extractPdfText(file)) || "No text found in this PDF.", "keeply-pdf.docx");
  if (id === "word-pdf") {
    const text = await wordText(file);
    if (!text) throw new Error("No text found in that Word file.");
    return textPdf(text, "keeply-word.pdf");
  }
  if (id === "pdf-compress") {
    const doc = await openPdf(file);
    const pdf = await PDFDocument.create();
    const pages = Math.min(doc.numPages, 20);
    for (let i = 1; i <= pages; i += 1) {
      const canvas = await renderPage(file, i, 1.1);
      const jpg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.62));
      if (!jpg) continue;
      const image = await pdf.embedJpg(new Uint8Array(await jpg.arrayBuffer()));
      const page = pdf.addPage([image.width, image.height]);
      page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
    }
    const blob = pdfBlob(await pdf.save());
    downloadBlob(blob, "keeply-small.pdf");
    return { blob, name: "keeply-small.pdf", preview: await previewPdf(blob), text: `${Math.round(file.size / 1024)} KB → ${Math.round(blob.size / 1024)} KB` };
  }
  if (id === "pdf-images") {
    const doc = await openPdf(file);
    const saved: { name: string; blob: Blob }[] = [];
    const pages = Math.min(doc.numPages, 12);
    for (let i = 1; i <= pages; i += 1) {
      const canvas = await renderPage(file, i, 1.3);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
      if (blob) saved.push({ name: `page-${i}.jpg`, blob });
    }
    if (!saved.length) throw new Error("No images found in that PDF.");
    const zipped = await zipFiles(saved, "keeply-pdf-images.zip");
    return { ...zipped, preview: URL.createObjectURL(saved[0].blob) };
  }
  if (id === "pdf-delete" || id === "pdf-reorder" || id === "pdf-blank" || id === "pdf-numbers" || id === "pdf-sign") {
    const src = await PDFDocument.load(await file.arrayBuffer());
    const total = src.getPageCount();
    const out = await PDFDocument.create();
    let indexes = src.getPageIndices();
    if (id === "pdf-delete") {
      const drop = new Set(pageList(values.pages || "", total).map((page) => page - 1));
      indexes = indexes.filter((index) => !drop.has(index));
    }
    if (id === "pdf-reorder") {
      const order = pageList(values.order || "", total);
      if (order.length) indexes = order.map((page) => page - 1);
    }
    if (id === "pdf-blank") {
      const keep: number[] = [];
      for (let i = 1; i <= total; i += 1) {
        const canvas = await renderPage(file, i, 0.4);
        const pixels = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
        let dark = 0;
        for (let p = 0; p < pixels.length; p += 16) {
          if (pixels[p] < 245 || pixels[p + 1] < 245 || pixels[p + 2] < 245) dark += 1;
        }
        if (dark > 8) keep.push(i - 1);
      }
      indexes = keep;
    }
    if (!indexes.length) throw new Error("No pages left in that PDF.");
    const copied = await out.copyPages(src, indexes);
    const font = await out.embedFont(StandardFonts.Helvetica);
    copied.forEach((page, index) => {
      out.addPage(page);
      if (id === "pdf-numbers") page.drawText(String(index + 1), { x: page.getWidth() / 2 - 6, y: 24, size: 12, font, color: rgb(0.2, 0.08, 0.12) });
      if (id === "pdf-sign") page.drawText(values.mark || "Keeply", { x: 48, y: 36, size: 16, font, color: rgb(0.55, 0.1, 0.22) });
    });
    const blob = pdfBlob(await out.save());
    downloadBlob(blob, `keeply-${id}.pdf`);
    return { blob, name: `keeply-${id}.pdf`, preview: await previewPdf(blob) };
  }

  if (id === "heic-jpg") {
    const heic2any = (await import("heic2any")).default;
    const converted = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.9 });
    const blob = Array.isArray(converted) ? converted[0] : converted;
    downloadBlob(blob, file.name.replace(/\.[^.]+$/, ".jpg"));
    return { blob, name: "photo.jpg", preview: URL.createObjectURL(blob) };
  }
  if (id === "image-ico") {
    const bitmap = await createImageBitmap(file);
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    const scale = Math.min(256 / bitmap.width, 256 / bitmap.height);
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    ctx.drawImage(bitmap, Math.round((256 - w) / 2), Math.round((256 - h) / 2), w, h);
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!png) throw new Error("Could not make that icon.");
    const pngBytes = new Uint8Array(await png.arrayBuffer());
    const header = new Uint8Array(22 + pngBytes.length);
    const view = new DataView(header.buffer);
    view.setUint16(2, 1, true);
    view.setUint16(4, 1, true);
    header[6] = 0;
    header[7] = 0;
    view.setUint16(10, 1, true);
    view.setUint16(12, 32, true);
    view.setUint32(14, pngBytes.length, true);
    view.setUint32(18, 22, true);
    header.set(pngBytes, 22);
    const blob = new Blob([header], { type: "image/x-icon" });
    downloadBlob(blob, "keeply.ico");
    return { blob, name: "keeply.ico", preview: canvas.toDataURL("image/png") };
  }
  if (id === "passport") {
    const { canvas, bitmap } = await drawBitmap(file);
    const ratio = 35 / 45;
    let width = bitmap.width;
    let height = width / ratio;
    if (height > bitmap.height) {
      height = bitmap.height;
      width = height * ratio;
    }
    const out = document.createElement("canvas");
    out.width = 413;
    out.height = 531;
    const outCtx = out.getContext("2d")!;
    outCtx.imageSmoothingEnabled = true;
    outCtx.imageSmoothingQuality = "high";
    outCtx.drawImage(canvas, (bitmap.width - width) / 2, (bitmap.height - height) / 2, width, height, 0, 0, 413, 531);
    return canvasBlob(out, "image/jpeg", "passport.jpg");
  }
  if (id === "multi-resize" || id === "multi-compress") {
    const saved: { name: string; blob: Blob }[] = [];
    for (const item of files) {
      const blob = id === "multi-resize"
        ? await resizeImage(item, num(values, "width", 1080), num(values, "height", 1080), false)
        : await compressImage(item, num(values, "quality", 0.7), false);
      saved.push({ name: item.name, blob });
    }
    const zipped = await zipFiles(saved, `keeply-${id}.zip`);
    return { ...zipped, preview: URL.createObjectURL(saved[0].blob) };
  }
  if (id === "border" || id === "tone" || id === "pixelate" || id === "image-text" || id === "strip-meta" || id === "ai-upscale") {
    const { bitmap } = await drawBitmap(file);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    if (id === "border") {
      const size = Math.max(2, num(values, "size", 24));
      canvas.width = bitmap.width + size * 2;
      canvas.height = bitmap.height + size * 2;
      ctx.fillStyle = values.hex || "#C81E4A";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, size, size);
    } else if (id === "pixelate") {
      const size = Math.max(2, num(values, "size", 12));
      const small = document.createElement("canvas");
      small.width = Math.max(1, Math.round(bitmap.width / size));
      small.height = Math.max(1, Math.round(bitmap.height / size));
      small.getContext("2d")!.drawImage(bitmap, 0, 0, small.width, small.height);
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(small, 0, 0, canvas.width, canvas.height);
    } else if (id === "ai-upscale") {
      canvas.width = bitmap.width * 2;
      canvas.height = bitmap.height * 2;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    } else {
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      if (id === "tone") ctx.filter = `brightness(${num(values, "brightness", 110)}%) contrast(${num(values, "contrast", 110)}%)`;
      ctx.drawImage(bitmap, 0, 0);
      if (id === "image-text") {
        ctx.font = `700 ${Math.max(22, Math.round(bitmap.width / 16))}px sans-serif`;
        ctx.fillStyle = "white";
        ctx.strokeStyle = "rgba(40,16,24,0.55)";
        ctx.lineWidth = 4;
        const label = values.mark || "Keeply";
        ctx.strokeText(label, 24, canvas.height - 32);
        ctx.fillText(label, 24, canvas.height - 32);
      }
    }
    return canvasBlob(canvas, "image/png", `${id}.png`);
  }
  if (id === "palette") {
    const { canvas, ctx } = await drawBitmap(file);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const counts = new Map<string, number>();
    for (let i = 0; i < pixels.length; i += 32) {
      const key = `${pixels[i] >> 4},${pixels[i + 1] >> 4},${pixels[i + 2] >> 4}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    const colors = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([key]) => {
      const [r, g, b] = key.split(",").map((part) => Number(part) * 16);
      return `#${[r, g, b].map((part) => part.toString(16).padStart(2, "0")).join("")}`;
    });
    const swatch = document.createElement("canvas");
    swatch.width = 480;
    swatch.height = 80;
    const paint = swatch.getContext("2d")!;
    colors.forEach((color, index) => {
      paint.fillStyle = color;
      paint.fillRect(index * 80, 0, 80, 80);
    });
    return { text: colors.join("\n"), preview: swatch.toDataURL("image/png") };
  }
  if (id === "ocr" || id === "ai-ocr") {
    const text = await ocrText(file);
    return { text: text || "No text found in that image." };
  }
  if (id === "ai-bg") {
    const blob = await removeBackground(file);
    return { blob, preview: URL.createObjectURL(blob) };
  }
  if (id === "ai-describe") {
    const text = await ocrText(file);
    return { text: await askAi("describe", text || `Describe a photo named ${file.name}. If no text is visible, say what a short caption should mention.`) };
  }

  if (id === "video-mp3" || id === "audio-convert") {
    const buffer = await decodeAudio(file);
    const format = id === "video-mp3" ? "mp3" : values.format || "mp3";
    const blob = format === "wav" ? encodeWav(buffer) : await encodeMp3(buffer);
    const name = `keeply.${format === "wav" ? "wav" : "mp3"}`;
    downloadBlob(blob, name);
    return { blob, name, text: `${Math.round(buffer.duration)} seconds` };
  }
  if (id === "extract-audio") {
    const buffer = await decodeAudio(file);
    const blob = encodeWav(buffer);
    downloadBlob(blob, "keeply-audio.wav");
    return { blob, name: "keeply-audio.wav", text: `${Math.round(buffer.duration)} seconds` };
  }
  if (id === "audio-trim") {
    const blob = encodeWav(sliceBuffer(await decodeAudio(file), num(values, "start"), num(values, "end", 8)));
    downloadBlob(blob, "keeply-trim.wav");
    return { blob, name: "keeply-trim.wav" };
  }
  if (id === "mp4-webm" || id === "video-compress" || id === "video-trim" || id === "video-mute" || id === "video-speed") {
    const video = await loadMedia(file, "video") as HTMLVideoElement;
    const start = id === "video-trim" ? num(values, "start") : 0;
    const end = id === "video-trim" ? num(values, "end", video.duration) : video.duration;
    URL.revokeObjectURL(video.src);
    const blob = await playAndCapture(file, start, end, id === "video-mute", id === "video-speed" ? num(values, "speed", 1.5) : 1);
    downloadBlob(blob, `keeply-${id}.webm`);
    return { blob, name: `keeply-${id}.webm`, preview: URL.createObjectURL(blob) };
  }
  if (id === "gif-maker") {
    const video = await loadMedia(file, "video") as HTMLVideoElement;
    const seconds = Math.min(6, Math.max(1, num(values, "seconds", 3)), video.duration || 3);
    const canvas = document.createElement("canvas");
    canvas.width = Math.min(480, video.videoWidth || 480);
    canvas.height = Math.round(canvas.width * ((video.videoHeight || 270) / (video.videoWidth || 480)));
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    const { GIFEncoder, quantize, applyPalette } = await import("gifenc");
    const gif = GIFEncoder();
    for (let t = 0; t < seconds; t += 0.15) {
      video.currentTime = t;
      await new Promise((resolve) => {
        video.onseeked = () => resolve(null);
      });
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const palette = quantize(data, 256);
      gif.writeFrame(applyPalette(data, palette), canvas.width, canvas.height, { palette, delay: 150 });
    }
    gif.finish();
    const gifBytes = gif.bytes();
    const copy = new Uint8Array(gifBytes.byteLength);
    copy.set(gifBytes);
    const blob = new Blob([copy], { type: "image/gif" });
    downloadBlob(blob, "keeply.gif");
    URL.revokeObjectURL(video.src);
    return { blob, name: "keeply.gif", preview: URL.createObjectURL(blob) };
  }

  if (id === "jwt") {
    const parts = (values.text || "").trim().split(".");
    if (parts.length < 2) throw new Error("Paste a JWT with two or three parts.");
    const decode = (part: string) => JSON.stringify(JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/"))), null, 2);
    return { text: `Header\n${decode(parts[0])}\n\nPayload\n${decode(parts[1])}` };
  }
  if (id === "json-ts") return { text: jsonToTs(JSON.parse(values.text || "")) };
  if (id === "json-csv") {
    const data = JSON.parse(values.text || "[]") as Record<string, unknown>[];
    if (!Array.isArray(data) || !data.length) throw new Error("Paste a JSON array of objects.");
    const keys = [...new Set(data.flatMap((row) => Object.keys(row)))];
    return { text: toCsv([keys, ...data.map((row) => keys.map((key) => String(row[key] ?? "")))]) };
  }
  if (id === "csv-json") {
    const rows = parseCsv(values.text || "");
    const keys = rows[0] || [];
    return { text: JSON.stringify(rows.slice(1).map((row) => Object.fromEntries(keys.map((key, index) => [key, row[index] || ""]))), null, 2) };
  }
  if (id === "uuid") return { text: crypto.randomUUID() };
  if (id === "hash") {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(values.text || ""));
    return { text: [...new Uint8Array(bytes)].map((item) => item.toString(16).padStart(2, "0")).join("") };
  }
  if (id === "url-codec") return { text: values.mode === "decode" ? decodeURIComponent(values.text || "") : encodeURIComponent(values.text || "") };
  if (id === "html-codec") {
    if (values.mode === "decode") {
      const box = document.createElement("textarea");
      box.innerHTML = values.text || "";
      return { text: box.value };
    }
    return { text: (values.text || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") };
  }
  if (id === "regex") {
    const found = [...(values.text || "").matchAll(new RegExp(values.pattern || "", "g"))].map((item) => item[0]);
    return { text: found.length ? found.join("\n") : "No match." };
  }
  if (id === "markdown") {
    return { text: (values.text || "").replace(/^### (.*)$/gm, "$1").replace(/^## (.*)$/gm, "$1").replace(/^# (.*)$/gm, "$1").replace(/\*\*(.*?)\*\*/g, "$1").replace(/\*(.*?)\*/g, "$1") };
  }
  if (id === "timestamp") {
    const raw = (values.text || "").trim();
    const date = /^\d+$/.test(raw) ? new Date(Number(raw) * (raw.length <= 10 ? 1000 : 1)) : new Date(raw);
    if (Number.isNaN(date.getTime())) throw new Error("Enter a Unix timestamp or a date.");
    return { text: `${date.toISOString()}\nUnix ${Math.round(date.getTime() / 1000)}` };
  }
  if (id === "sql-format") {
    return { text: (values.text || "").replace(/\s+/g, " ").replace(/\b(select|from|where|and|or|join|left|right|inner|order by|group by|limit|insert|update|delete|into|values|set)\b/gi, (word) => `\n${word.toUpperCase()}`).trim() };
  }
  if (id === "css-min") return { text: (values.text || "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").replace(/\s*([{}:;,])\s*/g, "$1").trim() };
  if (id === "html-min") return { text: (values.text || "").replace(/<!--[\s\S]*?-->/g, "").replace(/>\s+</g, "><").trim() };
  if (id === "beautify") {
    const text = values.text || "";
    try {
      return { text: JSON.stringify(JSON.parse(text), null, 2) };
    } catch {
      return { text: text.replace(/\{/g, "{\n").replace(/\}/g, "\n}").replace(/;/g, ";\n") };
    }
  }

  if (id === "emi" || id === "loan") {
    const amount = num(values, "amount", 500000);
    const months = Math.max(1, num(values, "months", 24));
    const emi = emiOf(amount, num(values, "rate", 12), months);
    const total = emi * months;
    return { text: id === "emi" ? `Monthly EMI ${emi.toFixed(2)}` : `Monthly ${emi.toFixed(2)} · Total ${total.toFixed(2)} · Interest ${(total - amount).toFixed(2)}` };
  }
  if (id === "discount") {
    const amount = num(values, "amount", 2000);
    const percent = num(values, "percent", 15);
    return { text: `Save ${(amount * percent) / 100} · Pay ${amount - (amount * percent) / 100}` };
  }
  if (id === "gst") {
    const amount = num(values, "amount", 1000);
    const percent = num(values, "percent", 18);
    if (values.mode === "remove") {
      const base = amount / (1 + percent / 100);
      return { text: `Base ${base.toFixed(2)} · GST ${(amount - base).toFixed(2)}` };
    }
    const tax = (amount * percent) / 100;
    return { text: `GST ${tax.toFixed(2)} · Total ${(amount + tax).toFixed(2)}` };
  }
  if (id === "salary") {
    const yearly = num(values, "amount", 1200000);
    return { text: `Monthly ${(yearly / 12).toFixed(2)} · Weekly ${(yearly / 52).toFixed(2)}` };
  }
  if (id === "currency") {
    const from = (values.from || "USD").trim().toUpperCase();
    const to = (values.to || "PKR").trim().toUpperCase();
    const response = await fetch(`https://open.er-api.com/v6/latest/${from}`);
    const data = await response.json();
    const rate = data?.rates?.[to];
    if (!rate) throw new Error("Could not load that currency rate.");
    return { text: `${num(values, "amount", 100)} ${from} = ${(num(values, "amount", 100) * rate).toFixed(2)} ${to}` };
  }
  if (id === "scientific") return { text: safeMath(values.text || "") };
  if (id === "random") {
    const min = Math.ceil(num(values, "min", 1));
    const max = Math.floor(num(values, "max", 100));
    const span = Math.max(1, max - min + 1);
    const bytes = new Uint32Array(1);
    crypto.getRandomValues(bytes);
    return { text: String(min + (bytes[0] % span)) };
  }
  if (id === "dice") {
    const count = Math.min(12, Math.max(1, num(values, "count", 2)));
    const sides = Math.min(100, Math.max(2, num(values, "sides", 6)));
    const rolls = Array.from({ length: count }, () => 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % sides));
    return { text: `${rolls.join(", ")} · Total ${rolls.reduce((sum, item) => sum + item, 0)}` };
  }
  if (id === "coin") return { text: crypto.getRandomValues(new Uint32Array(1))[0] % 2 ? "Heads" : "Tails" };
  if (id === "ai-summarize") return { text: await askAi("summarize", values.text || "") };
  if (id === "ai-grammar") return { text: await askAi("grammar", values.text || "") };
  if (id === "ai-notes") return { text: await askAi("notes", values.text || "") };
  if (id === "ai-pdf-summary") return { text: await askAi("summarize", await extractPdfText(file)) };

  throw new Error("Unknown tool.");
}
