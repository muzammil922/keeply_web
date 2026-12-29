"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Clock, Loader2, Sparkles } from "lucide-react";
import { GooButton, GooCard } from "@/features/shell/GooBox";
import { useAppPath } from "@/shared/appPath";
import { captureDownloads, downloadBlob } from "@/shared/files";
import { isLegacyTool, previewSheet, runNewTool } from "@/shared/newTools";
import { useKeeplySession } from "@/shared/session";
import { findTool, relatedTools, type ToolField } from "@/shared/toolCatalog";
import { ToolIcon } from "@/shared/toolIcons";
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
  makeQr,
  mergePdfs,
  pdfPageCount,
  pdfToImages,
  pdfToSvg,
  previewPdf,
  removeBackground,
  resizeImage,
  rotateImage,
  rotatePdf,
  splitPdf,
  svgToImage,
  textToPdf,
  watermarkImage,
} from "@/shared/tools";

function words(text: string) {
  const trimmed = text.trim();
  return `${trimmed ? trimmed.split(/\s+/).length : 0} words · ${text.length} characters`;
}

function changeCase(text: string, mode: string) {
  if (mode === "upper") return text.toUpperCase();
  if (mode === "lower") return text.toLowerCase();
  return text.toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function makePassword(length: number) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (value) => chars[value % chars.length]).join("");
}

function convertUnit(value: number, kind: string) {
  if (kind === "km-mi") return `${value} km = ${(value * 0.621371).toFixed(3)} miles`;
  if (kind === "mi-km") return `${value} miles = ${(value / 0.621371).toFixed(3)} km`;
  if (kind === "kg-lb") return `${value} kg = ${(value * 2.20462).toFixed(3)} lb`;
  if (kind === "lb-kg") return `${value} lb = ${(value / 2.20462).toFixed(3)} kg`;
  if (kind === "c-f") return `${value} °C = ${((value * 9) / 5 + 32).toFixed(1)} °F`;
  return `${value} °F = ${(((value - 32) * 5) / 9).toFixed(1)} °C`;
}

function hexToRgb(value: string) {
  const hex = value.trim().replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) throw new Error("Enter a 6-digit HEX color, like #C81E4A.");
  const num = Number.parseInt(hex, 16);
  return `RGB ${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
}

async function previewBlob(blob: Blob) {
  if (blob.type === "application/pdf") return previewPdf(blob);
  if (blob.type.startsWith("image/") || blob.type.startsWith("video/") || blob.type.startsWith("audio/")) return URL.createObjectURL(blob);
  return "";
}

function readIds(key: string) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value.map(String) : [];
  } catch {
    return [];
  }
}

function Field({ field, value, onChange }: { field: ToolField; value: string; onChange: (value: string) => void }) {
  if (field.kind === "select") {
    return (
      <label className="tool-field">{field.label}
        <select className="field" value={value} onChange={(event) => onChange(event.target.value)}>
          {(field.options || []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </label>
    );
  }
  if (field.kind === "area") {
    return (
      <label className="tool-field">{field.label}
        <textarea className="field" rows={6} value={value} placeholder={field.placeholder} onChange={(event) => onChange(event.target.value)} />
      </label>
    );
  }
  if (field.kind === "range") {
    return (
      <label className="tool-field">{field.label} {value}
        <input type="range" min={field.key === "quality" ? 0.3 : 60} max={field.key === "quality" ? 0.9 : 160} step={field.key === "quality" ? 0.05 : 1} value={value} onChange={(event) => onChange(event.target.value)} />
      </label>
    );
  }
  return (
    <label className="tool-field">{field.label}
      <input className="field" type={field.kind === "number" ? "number" : field.kind === "date" ? "date" : "text"} placeholder={field.placeholder} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

export default function ToolRunnerPage() {
  const params = useParams<{ tool: string }>();
  const path = useAppPath();
  const session = useKeeplySession();
  const meta = findTool(params.tool);
  const [files, setFiles] = useState<File[]>([]);
  const [format, setFormat] = useState<"image/jpeg" | "image/png" | "image/webp">("image/jpeg");
  const [svgFormat, setSvgFormat] = useState<"image/png" | "image/jpeg">("image/png");
  const [quality, setQuality] = useState(0.7);
  const [width, setWidth] = useState(1080);
  const [height, setHeight] = useState(1080);
  const [turn, setTurn] = useState(90);
  const [flip, setFlip] = useState<"horizontal" | "vertical">("horizontal");
  const [mark, setMark] = useState("Keeply");
  const [text, setText] = useState("");
  const [mode, setMode] = useState(params.tool === "base64" ? "encode" : "title");
  const [length, setLength] = useState(16);
  const [amount, setAmount] = useState(10);
  const [unit, setUnit] = useState("km-mi");
  const [birth, setBirth] = useState("2000-01-01");
  const [percent, setPercent] = useState(10);
  const [base, setBase] = useState(200);
  const [bill, setBill] = useState(1000);
  const [tip, setTip] = useState(10);
  const [people, setPeople] = useState(2);
  const [kg, setKg] = useState(70);
  const [cm, setCm] = useState(170);
  const [from, setFrom] = useState("2026-01-01");
  const [to, setTo] = useState("2026-12-26");
  const [hex, setHex] = useState("#C81E4A");
  const [values, setValues] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("");
  const [result, setResult] = useState("");
  const [before, setBefore] = useState("");
  const [beforeNote, setBeforeNote] = useState("");
  const [after, setAfter] = useState("");
  const [afterKind, setAfterKind] = useState<"image" | "video" | "audio" | "">("");
  const [downloads, setDownloads] = useState<{ blob: Blob; name: string }[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [favorite, setFavorite] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [runningClock, setRunningClock] = useState(false);
  const media = useRef<MediaRecorder | null>(null);
  const scanTimer = useRef<number>(0);

  useEffect(() => {
    const next: Record<string, string> = {};
    meta?.fields?.forEach((field) => {
      next[field.key] = field.value || "";
    });
    setValues(next);
    const recent = [params.tool, ...readIds("keeply_recent_tools").filter((id) => id !== params.tool)].slice(0, 8);
    localStorage.setItem("keeply_recent_tools", JSON.stringify(recent));
    setFavorite(readIds("keeply_fav_tools").includes(params.tool));
  }, [meta, params.tool]);

  useEffect(() => {
    let live = true;
    const file = files[0];
    if (!file) {
      setBefore("");
      setBeforeNote("");
      return;
    }
    (async () => {
      const name = file.name.toLowerCase();
      setBeforeNote("");
      if (file.type === "application/pdf" || name.endsWith(".pdf")) {
        const src = await previewPdf(file);
        if (live) setBefore(src);
        return;
      }
      if (file.type.startsWith("image/") || name.endsWith(".svg") || name.endsWith(".heic") || file.type.startsWith("video/") || file.type.startsWith("audio/")) {
        if (live) setBefore(URL.createObjectURL(file));
        return;
      }
      if (name.endsWith(".xlsx") || name.endsWith(".xls") || name.endsWith(".csv")) {
        const sheet = await previewSheet(file);
        if (live) {
          setBefore("");
          setBeforeNote(sheet);
        }
        return;
      }
      if (live) setBefore("");
    })().catch(() => {
      if (live) setBefore("");
    });
    return () => {
      live = false;
    };
  }, [files]);

  useEffect(() => {
    if (!runningClock) return;
    const started = Date.now() - elapsed * 1000;
    const timer = window.setInterval(() => {
      if (params.tool === "countdown") {
        const left = Math.max(0, Number(values.seconds || 60) - (Date.now() - started) / 1000);
        setElapsed(Number(values.seconds || 60) - left);
        if (left <= 0) setRunningClock(false);
        return;
      }
      setElapsed((Date.now() - started) / 1000);
    }, 200);
    return () => window.clearInterval(timer);
  }, [runningClock, params.tool, values.seconds]);

  const related = useMemo(() => relatedTools(params.tool), [params.tool]);

  if (!meta) return <p className="error">Unknown tool.</p>;
  const tool = meta;
  const plus = session?.quota.plan === "plus";

  const hasBeforeInput = tool.file
    ? files.length > 0
    : tool.fields?.length
      ? tool.fields.some((field) => Boolean((values[field.key] || "").trim()))
      : tool.id === "units" ? Boolean(amount)
        : tool.id === "age" ? Boolean(birth)
          : tool.id === "percent" ? Boolean(percent || base)
            : tool.id === "tip" ? Boolean(bill)
              : tool.id === "bmi" ? Boolean(kg || cm)
                : tool.id === "days" ? Boolean(from && to)
                  : tool.id === "color" ? Boolean(hex)
                    : tool.id === "password" ? Boolean(length)
                      : Boolean(text.trim());

  const beforeText = tool.file
    ? files.map((file) => file.name).join(", ") || "Choose a file to preview it here."
    : tool.fields?.length
      ? tool.fields.map((field) => `${field.label}: ${values[field.key] || field.placeholder || ""}`).join("\n")
      : tool.id === "units" ? `${amount} · ${({ "km-mi": "km to miles", "mi-km": "miles to km", "kg-lb": "kg to lb", "lb-kg": "lb to kg", "c-f": "°C to °F", "f-c": "°F to °C" } as Record<string, string>)[unit]}`
        : tool.id === "age" ? birth
          : tool.id === "percent" ? `${percent}% of ${base}`
            : tool.id === "tip" ? `Bill ${bill} · Tip ${tip}% · ${people} people`
              : tool.id === "bmi" ? `${kg} kg · ${cm} cm`
                : tool.id === "days" ? `${from} to ${to}`
                  : tool.id === "color" ? hex
                    : tool.id === "password" ? `${length} characters`
                      : text || "Fill the fields to preview the input.";

  function toggleFavorite() {
    const current = readIds("keeply_fav_tools");
    const next = current.includes(tool.id) ? current.filter((id) => id !== tool.id) : [tool.id, ...current];
    localStorage.setItem("keeply_fav_tools", JSON.stringify(next));
    setFavorite(next.includes(tool.id));
  }

  async function startLive(kind: "voice" | "screen" | "scan") {
    setError("");
    setStatus(kind === "scan" ? "Point the camera at a QR code." : "Recording...");
    const stream = kind === "screen"
      ? await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true })
      : await navigator.mediaDevices.getUserMedia(kind === "voice" ? { audio: true } : { video: true });
    if (kind === "scan") {
      const video = document.createElement("video");
      video.srcObject = stream;
      await video.play();
      const canvas = document.createElement("canvas");
      const tick = async () => {
        if (video.videoWidth) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(video, 0, 0);
          const Detector = (window as Window & { BarcodeDetector?: new (opts: { formats: string[] }) => { detect: (source: HTMLCanvasElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
          let value = "";
          if (Detector) {
            const codes = await new Detector({ formats: ["qr_code"] }).detect(canvas);
            value = codes[0]?.rawValue || "";
          } else {
            const jsQR = (await import("jsqr")).default;
            value = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)?.data || "";
          }
          if (value) {
            setResult(value);
            setStatus("Done.");
            stream.getTracks().forEach((track) => track.stop());
            return;
          }
        }
        scanTimer.current = window.setTimeout(() => { void tick(); }, 250);
      };
      void tick();
      return;
    }
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: recorder.mimeType || (kind === "voice" ? "audio/webm" : "video/webm") });
      downloadBlob(blob, kind === "voice" ? "keeply-voice.webm" : "keeply-screen.webm");
      setAfter(URL.createObjectURL(blob));
      setAfterKind(kind === "voice" ? "audio" : "video");
      setStatus("Done.");
      stream.getTracks().forEach((track) => track.stop());
    };
    media.current = recorder;
    recorder.start();
  }

  useEffect(() => {
    setDownloads([]);
    setAfter("");
    setAfterKind("");
    setResult("");
    setStatus("");
    setError("");
  }, [files, params.tool, text, values, format, quality, width, height, turn, flip, mark, svgFormat]);

  async function downloadOutput() {
    if (downloads.length) {
      downloads.forEach((item) => downloadBlob(item.blob, item.name));
      return;
    }
    if (after && afterKind === "image") {
      const response = await fetch(after);
      downloadBlob(await response.blob(), `${params.tool}.png`);
      return;
    }
    if (result) {
      downloadBlob(new Blob([result], { type: "text/plain" }), `${params.tool}.txt`);
    }
  }

  async function run() {
    setBusy(true);
    setError("");
    setStatus("");
    setResult("");
    setAfter("");
    setAfterKind("");
    setDownloads([]);
    try {
      if (tool.plus) throw new Error("AI Plus tools are locked — coming soon.");
      if (tool.file && !files.length) throw new Error("Choose a file first.");
      const { downloads: captured } = await captureDownloads(async () => {
        if (!isLegacyTool(params.tool)) {
          const output = await runNewTool(params.tool, files, { ...values, text: values.text || text }, Boolean(plus));
          if (output.text) setResult(output.text);
          if (output.preview) {
            setAfter(output.preview);
            setAfterKind(output.blob?.type.startsWith("video/") ? "video" : output.blob?.type.startsWith("audio/") ? "audio" : "image");
          } else if (output.blob) {
            const preview = await previewBlob(output.blob);
            if (preview) {
              setAfter(preview);
              setAfterKind(output.blob.type.startsWith("video/") ? "video" : output.blob.type.startsWith("audio/") ? "audio" : "image");
            }
          }
          return;
        }
        let blob: Blob | undefined;
        if (params.tool === "jpg-pdf") blob = await imagesToPdf(files);
        else if (params.tool === "pdf-jpg") blob = await pdfToImages(files[0]);
        else if (params.tool === "convert") blob = await convertImage(files[0], format);
        else if (params.tool === "compress") blob = await compressImage(files[0], quality);
        else if (params.tool === "resize") blob = await resizeImage(files[0], width, height);
        else if (params.tool === "bg") blob = await removeBackground(files[0]);
        else if (params.tool === "merge") blob = await mergePdfs(files);
        else if (params.tool === "split") blob = await splitPdf(files[0]);
        else if (params.tool === "rotate") blob = await rotateImage(files[0], turn);
        else if (params.tool === "flip") blob = await flipImage(files[0], flip);
        else if (params.tool === "grayscale") blob = await grayscaleImage(files[0]);
        else if (params.tool === "crop") blob = await cropSquare(files[0]);
        else if (params.tool === "watermark") blob = await watermarkImage(files[0], mark);
        else if (params.tool === "invert") blob = await invertImage(files[0]);
        else if (params.tool === "blur") blob = await blurImage(files[0]);
        else if (params.tool === "image-svg") blob = await imageToSvg(files[0]);
        else if (params.tool === "svg-image") blob = await svgToImage(files[0], svgFormat);
        else if (params.tool === "pdf-svg") blob = await pdfToSvg(files[0]);
        else if (params.tool === "rotate-pdf") blob = await rotatePdf(files[0]);
        else if (params.tool === "text-pdf") blob = await textToPdf(text);
        else if (params.tool === "image-info") setResult(await imageInfo(files[0]));
        else if (params.tool === "pdf-pages") setResult(await pdfPageCount(files[0]));
        else if (params.tool === "words") setResult(words(text));
        else if (params.tool === "case") setResult(changeCase(text, mode));
        else if (params.tool === "password") setResult(makePassword(length));
        else if (params.tool === "qr") {
          setAfter(await makeQr(text.trim() || "https://example.com"));
          setAfterKind("image");
        }
        else if (params.tool === "units") setResult(convertUnit(amount, unit));
        else if (params.tool === "age") {
          const start = new Date(birth);
          const now = new Date();
          let years = now.getFullYear() - start.getFullYear();
          const month = now.getMonth() - start.getMonth();
          if (month < 0 || (month === 0 && now.getDate() < start.getDate())) years -= 1;
          setResult(`${years} years old`);
        } else if (params.tool === "percent") setResult(`${percent}% of ${base} = ${(base * percent) / 100}`);
        else if (params.tool === "tip") {
          const total = bill + (bill * tip) / 100;
          setResult(`Total ${total.toFixed(2)} · Each person ${(total / Math.max(1, people)).toFixed(2)}`);
        } else if (params.tool === "bmi") {
          const meters = cm / 100;
          setResult(`BMI ${(kg / (meters * meters)).toFixed(1)}`);
        } else if (params.tool === "days") {
          setResult(`${Math.round((Date.parse(to) - Date.parse(from)) / 86400000)} days`);
        } else if (params.tool === "json") setResult(JSON.stringify(JSON.parse(text), null, 2));
        else if (params.tool === "base64") setResult(mode === "decode" ? atob(text) : btoa(unescape(encodeURIComponent(text))));
        else if (params.tool === "slug") setResult(text.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
        else if (params.tool === "clean") setResult(text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim());
        else if (params.tool === "color") setResult(hexToRgb(hex));
        if (blob) {
          setAfter(await previewBlob(blob));
          setAfterKind(blob.type.startsWith("video/") ? "video" : blob.type.startsWith("audio/") ? "audio" : "image");
        }
      });
      setDownloads(captured);
    } catch (err) {
      setStatus("");
      setError(err instanceof Error ? err.message : "Tool failed.");
    } finally {
      setBusy(false);
    }
  }

  const fileKind = files[0]?.type || "";
  const beforeMedia = before && (fileKind.startsWith("video/") ? "video" : fileKind.startsWith("audio/") ? "audio" : "image");

  return (
    <>
      <div className="page-banner">
        <div className="site-wrap">
          <Link className="back-link" href={path("/tools")}>All tools</Link>
          <h1>{tool.title}</h1>
          <p className="muted">This tool runs in your browser. Preview shows before and after.</p>
        </div>
      </div>
      <div className="page">
        <div className="site-wrap tool-layout">
          <GooCard className="stack">
            <div className="btn-row">
              <GooButton onClick={toggleFavorite}>{favorite ? "Saved favorite" : "Save favorite"}</GooButton>
            </div>
            {tool.plus ? <p className="muted">This AI Plus tool is locked for now — coming soon.</p> : null}
            {tool.file ? (
              <label className="drop">
                Choose {tool.pick || "file"}{tool.multiple ? "" : ""}
                <input hidden type="file" accept={tool.accept} multiple={tool.multiple} onChange={(e) => setFiles(Array.from(e.target.files || []))} />
              </label>
            ) : null}

            {tool.fields?.map((field) => (
              <Field key={field.key} field={field} value={values[field.key] || ""} onChange={(value) => setValues((current) => ({ ...current, [field.key]: value }))} />
            ))}

            {params.tool === "convert" ? (
              <label className="tool-field">Output format
                <select className="field" value={format} onChange={(e) => setFormat(e.target.value as typeof format)}>
                  <option value="image/jpeg">JPG</option>
                  <option value="image/png">PNG</option>
                  <option value="image/webp">WebP</option>
                </select>
              </label>
            ) : null}
            {params.tool === "svg-image" ? (
              <label className="tool-field">Output format
                <select className="field" value={svgFormat} onChange={(e) => setSvgFormat(e.target.value as typeof svgFormat)}>
                  <option value="image/png">PNG</option>
                  <option value="image/jpeg">JPG</option>
                </select>
              </label>
            ) : null}
            {params.tool === "compress" ? (
              <label className="tool-field">Quality {Math.round(quality * 100)}%
                <input type="range" min={0.3} max={0.9} step={0.05} value={quality} onChange={(e) => setQuality(Number(e.target.value))} />
              </label>
            ) : null}
            {params.tool === "resize" ? (
              <div className="btn-row">
                <label className="tool-field">Width in pixels<input className="field" type="number" placeholder="Width, like 1080" value={width} onChange={(e) => setWidth(Number(e.target.value))} /></label>
                <label className="tool-field">Height in pixels<input className="field" type="number" placeholder="Height, like 1080" value={height} onChange={(e) => setHeight(Number(e.target.value))} /></label>
              </div>
            ) : null}
            {params.tool === "rotate" ? (
              <label className="tool-field">Turn the photo
                <select className="field" value={turn} onChange={(e) => setTurn(Number(e.target.value))}>
                  <option value={90}>90°</option>
                  <option value={180}>180°</option>
                  <option value={270}>270°</option>
                </select>
              </label>
            ) : null}
            {params.tool === "flip" ? (
              <label className="tool-field">Mirror direction
                <select className="field" value={flip} onChange={(e) => setFlip(e.target.value as typeof flip)}>
                  <option value="horizontal">Left to right</option>
                  <option value="vertical">Top to bottom</option>
                </select>
              </label>
            ) : null}
            {params.tool === "watermark" ? (
              <label className="tool-field">Text to write on the photo
                <input className="field" placeholder="Your name or Keeply" value={mark} onChange={(e) => setMark(e.target.value)} />
              </label>
            ) : null}
            {["text-pdf", "words", "case", "qr", "json", "base64", "slug", "clean"].includes(params.tool) ? (
              <label className="tool-field">
                {params.tool === "qr" ? "Link or text for the QR code" : params.tool === "json" ? "JSON text" : params.tool === "slug" ? "Title to turn into a slug" : "Text"}
                <textarea
                  className="field"
                  rows={6}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={
                    params.tool === "qr" ? "https://example.com or any text"
                      : params.tool === "json" ? '{"name":"Keeply"}'
                        : params.tool === "base64" ? "Paste text to encode or decode"
                          : params.tool === "slug" ? "My first note"
                            : "Paste or type your text here"
                  }
                />
              </label>
            ) : null}
            {params.tool === "case" || params.tool === "base64" ? (
              <label className="tool-field">Choose the result style
                <select className="field" value={mode} onChange={(e) => setMode(e.target.value)}>
                  {params.tool === "case" ? (
                    <>
                      <option value="title">Title Case</option>
                      <option value="upper">UPPERCASE</option>
                      <option value="lower">lowercase</option>
                    </>
                  ) : (
                    <>
                      <option value="encode">Encode to Base64</option>
                      <option value="decode">Decode from Base64</option>
                    </>
                  )}
                </select>
              </label>
            ) : null}
            {params.tool === "password" ? (
              <label className="tool-field">Password length
                <input className="field" type="number" min={8} max={48} placeholder="Length, 8 to 48" value={length} onChange={(e) => setLength(Number(e.target.value))} />
              </label>
            ) : null}
            {params.tool === "units" ? (
              <>
                <label className="tool-field">Value to convert
                  <input className="field" type="number" placeholder="Number, like 10" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
                </label>
                <label className="tool-field">Conversion
                  <select className="field" value={unit} onChange={(e) => setUnit(e.target.value)}>
                    <option value="km-mi">km to miles</option>
                    <option value="mi-km">miles to km</option>
                    <option value="kg-lb">kg to lb</option>
                    <option value="lb-kg">lb to kg</option>
                    <option value="c-f">°C to °F</option>
                    <option value="f-c">°F to °C</option>
                  </select>
                </label>
              </>
            ) : null}
            {params.tool === "age" ? (
              <label className="tool-field">Birth date
                <input className="field" type="date" value={birth} onChange={(e) => setBirth(e.target.value)} />
              </label>
            ) : null}
            {params.tool === "percent" ? (
              <div className="btn-row">
                <label className="tool-field">Percent<input className="field" type="number" placeholder="Percent, like 10" value={percent} onChange={(e) => setPercent(Number(e.target.value))} /></label>
                <label className="tool-field">Number<input className="field" type="number" placeholder="Number, like 200" value={base} onChange={(e) => setBase(Number(e.target.value))} /></label>
              </div>
            ) : null}
            {params.tool === "tip" ? (
              <div className="btn-row">
                <label className="tool-field">Bill amount<input className="field" type="number" placeholder="Bill, like 1000" value={bill} onChange={(e) => setBill(Number(e.target.value))} /></label>
                <label className="tool-field">Tip percent<input className="field" type="number" placeholder="Tip %, like 10" value={tip} onChange={(e) => setTip(Number(e.target.value))} /></label>
                <label className="tool-field">People<input className="field" type="number" placeholder="People, like 2" value={people} onChange={(e) => setPeople(Number(e.target.value))} /></label>
              </div>
            ) : null}
            {params.tool === "bmi" ? (
              <div className="btn-row">
                <label className="tool-field">Weight in kg<input className="field" type="number" placeholder="Weight in kg, like 70" value={kg} onChange={(e) => setKg(Number(e.target.value))} /></label>
                <label className="tool-field">Height in cm<input className="field" type="number" placeholder="Height in cm, like 170" value={cm} onChange={(e) => setCm(Number(e.target.value))} /></label>
              </div>
            ) : null}
            {params.tool === "days" ? (
              <div className="btn-row">
                <label className="tool-field">Start date<input className="field" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
                <label className="tool-field">End date<input className="field" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
              </div>
            ) : null}
            {params.tool === "color" ? (
              <label className="tool-field">HEX color
                <input className="field" placeholder="#C81E4A" value={hex} onChange={(e) => setHex(e.target.value)} />
              </label>
            ) : null}

            {tool.live === "voice" || tool.live === "screen" || tool.live === "scan" ? (
              <div className="btn-row">
                <GooButton dark onClick={() => startLive(tool.live === "voice" ? "voice" : tool.live === "screen" ? "screen" : "scan").catch((err) => setError(err instanceof Error ? err.message : "Could not start."))}>
                  {tool.live === "scan" ? "Start camera" : "Start recording"}
                </GooButton>
                {tool.live !== "scan" ? <GooButton onClick={() => media.current?.stop()}>Stop recording</GooButton> : null}
              </div>
            ) : null}
            {tool.live === "stopwatch" || tool.live === "countdown" ? (
              <div className="btn-row">
                <GooButton dark onClick={() => setRunningClock(true)}>Start</GooButton>
                <GooButton onClick={() => setRunningClock(false)}>Stop</GooButton>
                <GooButton onClick={() => { setRunningClock(false); setElapsed(0); }}>Reset</GooButton>
              </div>
            ) : null}
            {tool.live === "calc" ? (
              <div className="tool-keys">
                {["7", "8", "9", "/", "4", "5", "6", "*", "1", "2", "3", "-", "0", ".", "(", ")", "+", "sqrt(", "pi"].map((key) => (
                  <button className="field" key={key} type="button" onClick={() => setValues((current) => ({ ...current, text: `${current.text || ""}${key}` }))}>{key}</button>
                ))}
              </div>
            ) : null}

            <div className="tool-preview">
              <figure>
                <figcaption>Before</figcaption>
                {before && beforeMedia === "video" ? <video src={before} controls /> : null}
                {before && beforeMedia === "audio" ? <audio src={before} controls /> : null}
                {before && beforeMedia === "image" ? <img src={before} alt="Before preview" /> : null}
                {!before ? (
                  tool.live === "stopwatch" || tool.live === "countdown" ? (
                    <pre className="tool-result">{`${(tool.live === "countdown" ? Math.max(0, Number(values.seconds || 60) - elapsed) : elapsed).toFixed(1)} s`}</pre>
                  ) : hasBeforeInput || beforeNote ? (
                    <pre className="tool-result">{beforeNote || beforeText}</pre>
                  ) : (
                    <div className="tool-empty">
                      <ToolIcon id={tool.id} />
                      <p>{tool.file ? "Choose a file to preview it here." : "Fill the fields to preview the input."}</p>
                    </div>
                  )
                ) : null}
              </figure>
              <figure>
                <figcaption>After</figcaption>
                {busy ? (
                  <div className="tool-empty">
                    <Loader2 size={24} className="tool-spin" />
                    <p>Working...</p>
                  </div>
                ) : (
                  <>
                    {after && afterKind === "image" ? <img src={after} alt="After preview" /> : null}
                    {after && afterKind === "video" ? <video src={after} controls /> : null}
                    {after && afterKind === "audio" ? <audio src={after} controls /> : null}
                    {!after && result ? <pre className="tool-result">{result}</pre> : null}
                    {!after && !result ? (
                      <div className="tool-empty">
                        {hasBeforeInput ? <Clock size={24} /> : <Sparkles size={24} />}
                        <p>{hasBeforeInput ? "Waiting... Run the tool to process." : "Run the tool to see the result here."}</p>
                      </div>
                    ) : null}
                    {after && result ? <pre className="tool-result">{result}</pre> : null}
                  </>
                )}
              </figure>
            </div>

            {tool.live === "voice" || tool.live === "screen" || tool.live === "scan" || tool.live === "stopwatch" || tool.live === "countdown" ? null : (
              downloads.length > 0 || Boolean(after) || Boolean(result) ? (
                <GooButton dark onClick={downloadOutput}>Download</GooButton>
              ) : (
                <GooButton dark disabled={busy || Boolean(tool.plus)} onClick={run}>
                  {tool.plus ? "Coming soon" : busy ? "Working..." : "Run tool"}
                </GooButton>
              )
            )}
            {status && !busy && status !== "Done." ? <p className="success">{status}</p> : null}
            {error ? <p className="error">{error}</p> : null}
          </GooCard>
          <GooCard>
            <h2>How this page works</h2>
            <p className="muted">{tool.text}. The left preview is before, and the right preview is after.</p>
            <h2>Related tools</h2>
            <div className="tool-related">
              {related.map((item) => (
                <Link key={item.id} href={path(`/tools/${item.id}`)}>
                  <ToolIcon id={item.id} />
                  <span>{item.title}</span>
                </Link>
              ))}
            </div>
          </GooCard>
        </div>
      </div>
    </>
  );
}
