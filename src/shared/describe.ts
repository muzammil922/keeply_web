export async function extractDescribePayload(file: File) {
  const payload: {
    fileName: string;
    mimeType: string;
    extractedText?: string;
    frames?: string[];
    durationSec?: number;
  } = {
    fileName: file.name,
    mimeType: file.type || "application/octet-stream",
  };

  if (file.type.startsWith("image/")) {
    payload.frames = [await imageToDataUrl(file, 768)];
  } else if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
    payload.extractedText = await extractPdfText(file);
  } else if (file.type.startsWith("video/")) {
    const frame = await videoFrame(file);
    payload.frames = frame.dataUrl ? [frame.dataUrl] : [];
    payload.durationSec = frame.durationSec;
    payload.extractedText = [
      `Video file: ${file.name}`,
      frame.durationSec ? `Length: about ${Math.round(frame.durationSec)} seconds` : "",
      frame.captions,
    ]
      .filter(Boolean)
      .join("\n");
  } else if (file.type.startsWith("audio/")) {
    payload.durationSec = await mediaDuration(file);
    payload.extractedText = "Audio file. Describe likely topic from the file name and length.";
  } else if (file.type.startsWith("text/")) {
    payload.extractedText = (await file.text()).slice(0, 6000);
  }

  return payload;
}

async function imageToDataUrl(file: Blob, max: number) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  ctx?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.72);
}

async function extractPdfText(file: File) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs`;
  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const pages = Math.min(doc.numPages, 8);
  let text = "";
  for (let i = 1; i <= pages; i += 1) {
    const page = await doc.getPage(i);
    const content = await page.getTextContent();
    text += content.items.map((item) => ("str" in item ? item.str : "")).join(" ") + "\n";
  }
  return text.slice(0, 6000);
}

async function mediaDuration(file: File) {
  return new Promise<number>((resolve) => {
    const url = URL.createObjectURL(file);
    const media = document.createElement(file.type.startsWith("video/") ? "video" : "audio");
    media.preload = "metadata";
    media.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(media.duration || 0);
    };
    media.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(0);
    };
    media.src = url;
  });
}

async function videoFrame(file: File) {
  return new Promise<{ dataUrl?: string; durationSec: number; captions: string }>((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    video.src = url;
    video.onloadeddata = () => {
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 768 / Math.max(video.videoWidth || 1, video.videoHeight || 1));
      canvas.width = Math.max(1, Math.round((video.videoWidth || 1) * scale));
      canvas.height = Math.max(1, Math.round((video.videoHeight || 1) * scale));
      const ctx = canvas.getContext("2d");
      ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.7);
      const durationSec = video.duration || 0;
      const captions = [...video.textTracks]
        .flatMap((track) => [...(track.cues || [])].map((cue) => ("text" in cue ? String(cue.text) : "")))
        .join(" ")
        .slice(0, 4000);
      URL.revokeObjectURL(url);
      resolve({ dataUrl, durationSec, captions });
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ durationSec: 0, captions: "" });
    };
  });
}
