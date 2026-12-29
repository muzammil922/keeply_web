import type { GrabQuality } from "@/shared/grab";

export type DeskKind = "grab" | "upload" | "library" | "notes" | "notes-pdf" | "prompt" | "note" | "tool" | "tools" | "ask";

export type DeskAction = {
  kind: DeskKind;
  text: string;
  href?: string;
  label?: string;
  askNotes?: boolean;
  pickNoteFile?: boolean;
  url?: string;
  tool?: string;
  quality?: GrabQuality;
};

export type DeskTool = {
  id: string;
  keys: string[];
  href: string;
  name: string;
  accept: string;
  multiple?: boolean;
};

export const DESK_TOOLS: DeskTool[] = [
  { id: "jpg-pdf", keys: ["jpg to pdf", "jpg-pdf", "photos into"], href: "/tools/jpg-pdf", name: "JPG to PDF", accept: "image/*", multiple: true },
  { id: "pdf-jpg", keys: ["pdf to jpg", "pdf-jpg"], href: "/tools/pdf-jpg", name: "PDF to JPG", accept: "application/pdf" },
  { id: "merge", keys: ["merge"], href: "/tools/merge", name: "Merge PDF", accept: "application/pdf", multiple: true },
  { id: "split", keys: ["split"], href: "/tools/split", name: "Split PDF", accept: "application/pdf" },
  { id: "compress", keys: ["compress"], href: "/tools/compress", name: "Compress", accept: "image/*" },
  { id: "resize", keys: ["resize"], href: "/tools/resize", name: "Resize", accept: "image/*" },
  { id: "convert", keys: ["convert"], href: "/tools/convert", name: "Image convert", accept: "image/*" },
  { id: "bg", keys: ["background", "bg remover", "remove bg"], href: "/tools/bg", name: "BG remover", accept: "image/*" },
  { id: "rotate", keys: ["rotate image", "rotate photo"], href: "/tools/rotate", name: "Rotate image", accept: "image/*" },
  { id: "flip", keys: ["flip", "mirror"], href: "/tools/flip", name: "Flip image", accept: "image/*" },
  { id: "grayscale", keys: ["grayscale", "black and white"], href: "/tools/grayscale", name: "Black and white", accept: "image/*" },
  { id: "crop", keys: ["crop", "square"], href: "/tools/crop", name: "Square crop", accept: "image/*" },
  { id: "watermark", keys: ["watermark"], href: "/tools/watermark", name: "Watermark", accept: "image/*" },
  { id: "rotate-pdf", keys: ["rotate pdf"], href: "/tools/rotate-pdf", name: "Rotate PDF", accept: "application/pdf" },
  { id: "pdf-svg", keys: ["pdf to svg", "pdf-svg"], href: "/tools/pdf-svg", name: "PDF to SVG", accept: "application/pdf" },
  { id: "image-svg", keys: ["image to svg", "photo to svg", "image-svg"], href: "/tools/image-svg", name: "Image to SVG", accept: "image/*" },
  { id: "svg-image", keys: ["svg to image", "svg to png", "svg to jpg", "svg-image"], href: "/tools/svg-image", name: "SVG to image", accept: "image/svg+xml,.svg" },
  { id: "invert", keys: ["invert"], href: "/tools/invert", name: "Invert colors", accept: "image/*" },
  { id: "blur", keys: ["blur"], href: "/tools/blur", name: "Blur image", accept: "image/*" },
  { id: "image-info", keys: ["image info"], href: "/tools/image-info", name: "Image info", accept: "image/*" },
  { id: "pdf-pages", keys: ["pdf pages", "page count"], href: "/tools/pdf-pages", name: "PDF pages", accept: "application/pdf" },
];

export function findUrl(text: string) {
  return text.match(/https?:\/\/[^\s]+/i)?.[0];
}

export function grabFollowUpQuality(question: string): GrabQuality | undefined {
  const quality = grabQualityFromText(question);
  if (quality) return quality;
  if (/\b(download|dowload|dowlaed|grab|save it|get it)\b/i.test(question)) return "best";
  return undefined;
}

export function grabQualityFromText(question: string): GrabQuality | undefined {
  const q = question.replace(/https?:\/\/[^\s]+/gi, " ").toLowerCase();
  if (/\b(mp3|audio|song)\b/.test(q)) return "audio";
  if (/\bthumbnail\b/.test(q)) return "thumbnail";
  if (/\b(image|photo|picture)\b/.test(q) && !/\b(video|mp4)\b/.test(q)) return "image";
  if (/\b1080p?\b/.test(q)) return "1080";
  if (/\b720p?\b/.test(q)) return "720";
  if (/\b480p?\b/.test(q)) return "480";
  if (/\b(best|mp4|video)\b/.test(q)) return "best";
  return undefined;
}

export function findDeskTool(question: string) {
  const q = question.toLowerCase();
  return DESK_TOOLS.find((item) => item.keys.some((key) => q.includes(key)));
}

export function planDesk(question: string): DeskAction {
  const q = question.toLowerCase();
  const url = findUrl(question);
  const quality = url ? grabQualityFromText(question) : undefined;

  if (/\b(make a note|create a note|extract|describe)\b/.test(q)) {
    return {
      kind: "note",
      text: "Upload a file or video you own. I will make a note from it, and later answers will use that note.",
      pickNoteFile: true,
      label: "Upload",
    };
  }

  if (/\b(upload|choose a file)\b/.test(q)) {
    return {
      kind: "upload",
      text: url
        ? "I can take that direct file link and save it in this chat."
        : "Choose a file you own, or paste a direct file link you are allowed to keep.",
      url,
      label: url ? undefined : "Choose a file",
    };
  }

  if (/\b(library|my files|saved files)\b/.test(q)) {
    return { kind: "library", text: "", href: "/library", label: "Open library" };
  }

  if (/\b(my notes|what notes|list notes)\b/.test(q)) {
    return { kind: "notes", text: "", href: "/notes", label: "Open notes" };
  }

  if (/\bnotes?\b/.test(q) && /\bpdf\b/.test(q)) {
    return { kind: "notes-pdf", text: "I will turn your notes into a PDF in this chat." };
  }

  if (/\b(video prompt|make a prompt|write a prompt)\b/.test(q)) {
    return { kind: "prompt", text: "" };
  }

  const tool = findDeskTool(question);
  if (tool && /\b(open|use|run|tool|compress|resize|convert|merge|split|jpg|pdf|background|bg)\b/.test(q)) {
    return {
      kind: "tool",
      text: `${tool.name} runs in this chat. Choose the file${tool.multiple ? "s" : ""} and I will do the work here.`,
      tool: tool.id,
      href: tool.href,
      label: `Choose file${tool.multiple ? "s" : ""}`,
    };
  }

  if (/\btools\b/.test(q)) {
    return { kind: "tools", text: "Pick a tool and choose a file. I will run it in this chat.", href: "/tools", label: "Open tools" };
  }

  if (url && (/\b(grab|download|save this|keep this)\b/.test(q) || quality || !/\bupload\b/.test(q))) {
    return {
      kind: "grab",
      text: "I can grab that link in this chat. The file saves to this device.",
      url,
      quality,
    };
  }

  if (/\bgrab\b/.test(q)) {
    return { kind: "grab", text: "Paste a link you own or are allowed to keep. I will grab it here." };
  }

  return { kind: "ask", text: "", askNotes: true };
}
