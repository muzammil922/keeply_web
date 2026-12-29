import { degrees, PDFDocument, StandardFonts } from "pdf-lib";
import { downloadBlob } from "./files";

function pdfBlob(bytes: Uint8Array) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy], { type: "application/pdf" });
}

export async function imagesToPdf(files: File[]) {
  const pdf = await PDFDocument.create();
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const image = file.type.includes("png") ? await pdf.embedPng(bytes) : await pdf.embedJpg(await toJpegBytes(file));
    const page = pdf.addPage([image.width, image.height]);
    page.drawImage(image, { x: 0, y: 0, width: image.width, height: image.height });
  }
  const out = await pdf.save();
  const blob = pdfBlob(out);
  downloadBlob(blob, "keeply-images.pdf");
  return blob;
}

export async function pdfToImages(file: File) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs`;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const pages = Math.min(doc.numPages, 12);
  let first: Blob | undefined;
  for (let i = 1; i <= pages; i += 1) {
    const page = await doc.getPage(i);
    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: canvas.getContext("2d")!, viewport }).promise;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (blob) downloadBlob(blob, `page-${i}.jpg`);
    if (i === 1 && blob) first = blob;
  }
  return first;
}

export async function mergePdfs(files: File[]) {
  const merged = await PDFDocument.create();
  for (const file of files) {
    const src = await PDFDocument.load(await file.arrayBuffer());
    const pages = await merged.copyPages(src, src.getPageIndices());
    pages.forEach((page) => merged.addPage(page));
  }
  const blob = pdfBlob(await merged.save());
  downloadBlob(blob, "keeply-merged.pdf");
  return blob;
}

export async function splitPdf(file: File) {
  const src = await PDFDocument.load(await file.arrayBuffer());
  let first: Blob | undefined;
  for (const index of src.getPageIndices()) {
    const next = await PDFDocument.create();
    const [page] = await next.copyPages(src, [index]);
    next.addPage(page);
    const blob = pdfBlob(await next.save());
    downloadBlob(blob, `page-${index + 1}.pdf`);
    if (index === 0) first = blob;
  }
  return first;
}

export async function convertImage(file: File, type: "image/jpeg" | "image/png" | "image/webp", quality = 0.9, download = true) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Convert failed");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (type === "image/jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(bitmap, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  if (!blob) throw new Error("Convert failed");
  const ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
  if (download) downloadBlob(blob, `${file.name.replace(/\.[^.]+$/, "")}.${ext}`);
  return blob;
}

export async function compressImage(file: File, quality: number, download = true) {
  return convertImage(file, "image/jpeg", quality, download);
}

export async function resizeImage(file: File, width: number, height: number, download = true) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Resize failed");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, file.type || "image/jpeg", 0.92));
  if (!blob) throw new Error("Resize failed");
  if (download) downloadBlob(blob, `resized-${file.name}`);
  return blob;
}

async function canvasBlob(canvas: HTMLCanvasElement, type: string, name: string) {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.92));
  if (!blob) throw new Error("Could not save that image.");
  downloadBlob(blob, name);
  return blob;
}

export async function rotateImage(file: File, degrees: number) {
  const bitmap = await createImageBitmap(file);
  const turn = ((degrees % 360) + 360) % 360;
  const swap = turn === 90 || turn === 270;
  const canvas = document.createElement("canvas");
  canvas.width = swap ? bitmap.height : bitmap.width;
  canvas.height = swap ? bitmap.width : bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not rotate that image.");
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((turn * Math.PI) / 180);
  ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
  return canvasBlob(canvas, file.type || "image/png", `rotated-${file.name}`);
}

export async function flipImage(file: File, direction: "horizontal" | "vertical") {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not flip that image.");
  ctx.translate(direction === "horizontal" ? canvas.width : 0, direction === "vertical" ? canvas.height : 0);
  ctx.scale(direction === "horizontal" ? -1 : 1, direction === "vertical" ? -1 : 1);
  ctx.drawImage(bitmap, 0, 0);
  return canvasBlob(canvas, file.type || "image/png", `flipped-${file.name}`);
}

export async function grayscaleImage(file: File) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not edit that image.");
  ctx.drawImage(bitmap, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const gray = pixels.data[i] * 0.3 + pixels.data[i + 1] * 0.59 + pixels.data[i + 2] * 0.11;
    pixels.data[i] = gray;
    pixels.data[i + 1] = gray;
    pixels.data[i + 2] = gray;
  }
  ctx.putImageData(pixels, 0, 0);
  return canvasBlob(canvas, "image/png", `${file.name.replace(/\.[^.]+$/, "")}-gray.png`);
}

export async function cropSquare(file: File) {
  const bitmap = await createImageBitmap(file);
  const size = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not crop that image.");
  ctx.drawImage(bitmap, (bitmap.width - size) / 2, (bitmap.height - size) / 2, size, size, 0, 0, size, size);
  return canvasBlob(canvas, file.type || "image/png", `square-${file.name}`);
}

export async function watermarkImage(file: File, text: string) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not watermark that image.");
  ctx.drawImage(bitmap, 0, 0);
  const size = Math.max(18, Math.round(bitmap.width / 18));
  ctx.font = `700 ${size}px sans-serif`;
  ctx.fillStyle = "rgba(255,255,255,0.82)";
  ctx.strokeStyle = "rgba(40,16,24,0.45)";
  ctx.lineWidth = 3;
  const label = text.trim() || "Keeply";
  const x = 24;
  const y = canvas.height - 28;
  ctx.strokeText(label, x, y);
  ctx.fillText(label, x, y);
  return canvasBlob(canvas, file.type || "image/png", `marked-${file.name}`);
}

export async function imageInfo(file: File) {
  const bitmap = await createImageBitmap(file);
  return `${file.name}\n${bitmap.width} × ${bitmap.height}\n${file.type || "image"}\n${Math.max(1, Math.round(file.size / 1024))} KB`;
}

export async function rotatePdf(file: File) {
  const pdf = await PDFDocument.load(await file.arrayBuffer());
  for (const page of pdf.getPages()) {
    page.setRotation(degrees((page.getRotation().angle + 90) % 360));
  }
  const blob = pdfBlob(await pdf.save());
  downloadBlob(blob, "keeply-rotated.pdf");
  return blob;
}

export async function textToPdf(text: string) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([612, 792]);
  const lines = text.split(/\n/).flatMap((line) => line.match(/.{1,88}/g) || [""]).slice(0, 42);
  lines.forEach((line, index) => {
    page.drawText(line, { x: 48, y: 740 - index * 16, size: 12, font });
  });
  const blob = pdfBlob(await pdf.save());
  downloadBlob(blob, "keeply-text.pdf");
  return blob;
}

export async function makeQr(text: string) {
  const QRCode = await import("qrcode");
  return QRCode.toDataURL(text, { margin: 1, width: 512 });
}

async function refineCutoutAlpha(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return blob;
  ctx.drawImage(bitmap, 0, 0);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = img.data;
  const low = 28;
  const high = 155;
  const range = high - low;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a <= low) {
      data[i + 3] = 0;
    } else if (a >= high) {
      data[i + 3] = 255;
    } else {
      const t = (a - low) / range;
      const smooth = t * t * (3 - 2 * t);
      data[i + 3] = Math.round(smooth * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return new Promise<Blob>((resolve) => {
    canvas.toBlob((out) => resolve(out || blob), "image/png", 1);
  });
}

export async function removeBackground(file: File) {
  const { removeBackground: runBgRemoval } = await import("@imgly/background-removal");
  const raw = await runBgRemoval(file, {
    model: "isnet",
    device: "cpu",
    output: { format: "image/png", quality: 1 },
  });
  const blob = await refineCutoutAlpha(raw);
  downloadBlob(blob, `${file.name.replace(/\.[^.]+$/, "")}-nobg.png`);
  return blob;
}

async function fileDataUrl(file: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read that file."));
    reader.readAsDataURL(file);
  });
}

export async function previewPdf(file: Blob) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs`;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const page = await doc.getPage(1);
  const viewport = page.getViewport({ scale: 1.1 });
  const canvas = document.createElement("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({ canvasContext: canvas.getContext("2d")!, viewport }).promise;
  return canvas.toDataURL("image/jpeg", 0.82);
}

async function renderPdfPage(file: File) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs`;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const page = await doc.getPage(1);
  const viewport = page.getViewport({ scale: 2.0 });
  const canvas = document.createElement("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  await page.render({ canvasContext: canvas.getContext("2d")!, viewport }).promise;
  return canvas;
}

export async function pdfToSvg(file: File) {
  const canvas = await renderPdfPage(file);
  const image = canvas.toDataURL("image/png");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${canvas.width} ${canvas.height}"><image href="${image}" width="${canvas.width}" height="${canvas.height}"/></svg>`;
  const blob = new Blob([svg], { type: "image/svg+xml" });
  downloadBlob(blob, `${file.name.replace(/\.[^.]+$/, "")}.svg`);
  return blob;
}

export async function imageToSvg(file: File) {
  const bitmap = await createImageBitmap(file);
  const image = await fileDataUrl(file);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${bitmap.width}" height="${bitmap.height}" viewBox="0 0 ${bitmap.width} ${bitmap.height}"><image href="${image}" width="${bitmap.width}" height="${bitmap.height}"/></svg>`;
  const blob = new Blob([svg], { type: "image/svg+xml" });
  downloadBlob(blob, `${file.name.replace(/\.[^.]+$/, "")}.svg`);
  return blob;
}

export async function svgToImage(file: File, type: "image/png" | "image/jpeg") {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth || 1024;
    canvas.height = image.naturalHeight || 1024;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Could not read that SVG.");
    if (type === "image/jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvasBlob(canvas, type, `${file.name.replace(/\.[^.]+$/, "")}.${type === "image/png" ? "png" : "jpg"}`);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function invertImage(file: File) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not invert that image.");
  ctx.drawImage(bitmap, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    pixels.data[i] = 255 - pixels.data[i];
    pixels.data[i + 1] = 255 - pixels.data[i + 1];
    pixels.data[i + 2] = 255 - pixels.data[i + 2];
  }
  ctx.putImageData(pixels, 0, 0);
  return canvasBlob(canvas, "image/png", `${file.name.replace(/\.[^.]+$/, "")}-invert.png`);
}

export async function blurImage(file: File) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not blur that image.");
  ctx.filter = "blur(8px)";
  ctx.drawImage(bitmap, 0, 0);
  return canvasBlob(canvas, file.type || "image/png", `blur-${file.name}`);
}

export async function pdfPageCount(file: File) {
  const pdf = await PDFDocument.load(await file.arrayBuffer());
  return `${pdf.getPageCount()} pages`;
}

async function toJpegBytes(file: File) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) throw new Error("Could not read image");
  return new Uint8Array(await blob.arrayBuffer());
}
