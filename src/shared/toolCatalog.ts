export type ToolGroup = "PDF" | "Image" | "Video" | "Developer" | "Calculators" | "Text" | "Security" | "Daily" | "AI";

export type ToolField = {
  key: string;
  label: string;
  placeholder?: string;
  kind?: "text" | "number" | "date" | "select" | "area" | "range";
  options?: { value: string; label: string }[];
  value?: string;
};

export type ToolItem = {
  id: string;
  title: string;
  text: string;
  group: ToolGroup;
  keys: string;
  accept?: string;
  multiple?: boolean;
  file?: boolean;
  pick?: string;
  plus?: boolean;
  live?: "voice" | "screen" | "scan" | "stopwatch" | "countdown" | "calc";
  fields?: ToolField[];
  related?: string[];
};

export const TOOL_GROUPS: ToolGroup[] = ["PDF", "Image", "Video", "Developer", "Calculators", "Text", "Security", "Daily", "AI"];

const excel = ".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv";
const word = ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export const TOOLS: ToolItem[] = [
  { id: "jpg-pdf", title: "JPG to PDF", text: "Turn photos into one PDF", group: "PDF", keys: "jpg pdf photo", accept: "image/*", multiple: true, file: true, pick: "photos", related: ["pdf-jpg", "merge", "pdf-compress"] },
  { id: "pdf-jpg", title: "PDF to JPG", text: "Export PDF pages as images", group: "PDF", keys: "pdf jpg image", accept: "application/pdf", file: true, pick: "PDF", related: ["jpg-pdf", "pdf-svg", "pdf-images"] },
  { id: "merge", title: "Merge PDF", text: "Join PDF files", group: "PDF", keys: "merge join pdf", accept: "application/pdf", multiple: true, file: true, pick: "PDFs", related: ["split", "pdf-reorder", "pdf-compress"] },
  { id: "split", title: "Split PDF", text: "Save each page separately", group: "PDF", keys: "split pdf pages", accept: "application/pdf", file: true, pick: "PDF", related: ["merge", "pdf-delete", "pdf-pages"] },
  { id: "rotate-pdf", title: "Rotate PDF", text: "Turn every page 90 degrees", group: "PDF", keys: "rotate pdf", accept: "application/pdf", file: true, pick: "PDF" },
  { id: "text-pdf", title: "Text to PDF", text: "Save a note or letter as PDF", group: "PDF", keys: "text pdf letter note", related: ["word-pdf", "excel-pdf"] },
  { id: "pdf-svg", title: "PDF to SVG", text: "Save the first PDF page as SVG", group: "PDF", keys: "pdf svg", accept: "application/pdf", file: true, pick: "PDF" },
  { id: "pdf-pages", title: "PDF pages", text: "Count pages in a PDF", group: "PDF", keys: "pdf pages count", accept: "application/pdf", file: true, pick: "PDF" },
  { id: "pdf-compress", title: "PDF compress", text: "Make a PDF file smaller", group: "PDF", keys: "pdf compress shrink", accept: "application/pdf", file: true, pick: "PDF", related: ["pdf-jpg", "merge"] },
  { id: "pdf-word", title: "PDF to Word", text: "Save PDF text as a Word file", group: "PDF", keys: "pdf word docx", accept: "application/pdf", file: true, pick: "PDF", related: ["word-pdf", "pdf-text"] },
  { id: "word-pdf", title: "Word to PDF", text: "Turn a Word file into PDF", group: "PDF", keys: "word pdf docx", accept: word, file: true, pick: "Word file", related: ["pdf-word", "text-pdf"] },
  { id: "excel-pdf", title: "Excel to PDF", text: "Turn a spreadsheet into PDF", group: "PDF", keys: "excel pdf spreadsheet", accept: excel, file: true, pick: "Excel file", related: ["pdf-excel", "excel-image"] },
  { id: "pdf-excel", title: "PDF to Excel", text: "Save PDF text into a spreadsheet", group: "PDF", keys: "pdf excel spreadsheet", accept: "application/pdf", file: true, pick: "PDF", related: ["excel-pdf", "pdf-text"] },
  { id: "pdf-text", title: "PDF to text", text: "Copy the text out of a PDF", group: "PDF", keys: "pdf text extract", accept: "application/pdf", file: true, pick: "PDF" },
  { id: "pdf-images", title: "PDF page images", text: "Save each PDF page as a JPG", group: "PDF", keys: "pdf images extract pages", accept: "application/pdf", file: true, pick: "PDF" },
  { id: "pdf-delete", title: "Delete PDF pages", text: "Remove pages you do not need", group: "PDF", keys: "pdf delete pages", accept: "application/pdf", file: true, pick: "PDF", fields: [{ key: "pages", label: "Pages to delete", placeholder: "Pages, like 2,4,5", value: "2" }] },
  { id: "pdf-reorder", title: "Reorder PDF pages", text: "Put PDF pages in a new order", group: "PDF", keys: "pdf reorder pages", accept: "application/pdf", file: true, pick: "PDF", fields: [{ key: "order", label: "New page order", placeholder: "Order, like 3,1,2", value: "1,2,3" }] },
  { id: "pdf-numbers", title: "Add page numbers", text: "Write page numbers on a PDF", group: "PDF", keys: "pdf page numbers", accept: "application/pdf", file: true, pick: "PDF" },
  { id: "pdf-sign", title: "Sign PDF", text: "Add a name or short text to a PDF", group: "PDF", keys: "pdf sign signature text", accept: "application/pdf", file: true, pick: "PDF", fields: [{ key: "mark", label: "Name or signature text", placeholder: "Your name", value: "Keeply" }] },
  { id: "pdf-blank", title: "Remove blank pages", text: "Drop empty pages from a PDF", group: "PDF", keys: "pdf blank pages", accept: "application/pdf", file: true, pick: "PDF" },

  { id: "convert", title: "Image convert", text: "JPG, PNG, or WebP", group: "Image", keys: "convert jpg png webp", accept: "image/*", file: true, pick: "image" },
  { id: "compress", title: "Compress", text: "Reduce image file size", group: "Image", keys: "compress shrink image", accept: "image/*", file: true, pick: "image" },
  { id: "resize", title: "Resize", text: "Increase or shrink dimensions", group: "Image", keys: "resize image size", accept: "image/*", file: true, pick: "image" },
  { id: "bg", title: "BG remover", text: "Cut out the background", group: "Image", keys: "background remove bg", accept: "image/*", file: true, pick: "image" },
  { id: "rotate", title: "Rotate image", text: "Turn a photo left or right", group: "Image", keys: "rotate image photo", accept: "image/*", file: true, pick: "image" },
  { id: "flip", title: "Flip image", text: "Mirror a photo", group: "Image", keys: "flip mirror image", accept: "image/*", file: true, pick: "image" },
  { id: "grayscale", title: "Black and white", text: "Make a photo grayscale", group: "Image", keys: "grayscale black white", accept: "image/*", file: true, pick: "image" },
  { id: "crop", title: "Square crop", text: "Crop a photo to a square", group: "Image", keys: "crop square image", accept: "image/*", file: true, pick: "image" },
  { id: "watermark", title: "Watermark", text: "Write a name on a photo", group: "Image", keys: "watermark mark photo", accept: "image/*", file: true, pick: "image" },
  { id: "image-info", title: "Image info", text: "See size, type, and dimensions", group: "Image", keys: "image info size dimensions", accept: "image/*", file: true, pick: "image" },
  { id: "image-svg", title: "Image to SVG", text: "Save a photo as an SVG file", group: "Image", keys: "image svg photo", accept: "image/*", file: true, pick: "image" },
  { id: "svg-image", title: "SVG to image", text: "Turn an SVG into PNG or JPG", group: "Image", keys: "svg png jpg image", accept: "image/svg+xml,.svg", file: true, pick: "SVG" },
  { id: "invert", title: "Invert colors", text: "Flip photo colors", group: "Image", keys: "invert negative image", accept: "image/*", file: true, pick: "image" },
  { id: "blur", title: "Blur image", text: "Soften a photo", group: "Image", keys: "blur soft image", accept: "image/*", file: true, pick: "image" },
  { id: "image-excel", title: "Image to Excel", text: "Read text from a photo into Excel", group: "Image", keys: "image excel ocr spreadsheet", accept: "image/*", file: true, pick: "image", related: ["ocr", "pdf-excel"] },
  { id: "excel-image", title: "Excel to image", text: "Save a spreadsheet as a picture", group: "Image", keys: "excel image spreadsheet", accept: excel, file: true, pick: "Excel file", related: ["excel-pdf", "image-excel"] },
  { id: "heic-jpg", title: "HEIC to JPG", text: "Turn an iPhone photo into JPG", group: "Image", keys: "heic jpg iphone", accept: ".heic,.heif,image/heic,image/heif", file: true, pick: "HEIC photo" },
  { id: "image-ico", title: "Image to ICO", text: "Make a favicon from a photo", group: "Image", keys: "ico favicon image", accept: "image/*", file: true, pick: "image" },
  { id: "passport", title: "Passport photo", text: "Crop a photo to passport size", group: "Image", keys: "passport photo size", accept: "image/*", file: true, pick: "photo", related: ["crop", "resize"] },
  { id: "multi-resize", title: "Resize many images", text: "Resize several photos at once", group: "Image", keys: "resize many images", accept: "image/*", multiple: true, file: true, pick: "images", fields: [{ key: "width", label: "Width in pixels", placeholder: "Width, like 1080", kind: "number", value: "1080" }, { key: "height", label: "Height in pixels", placeholder: "Height, like 1080", kind: "number", value: "1080" }] },
  { id: "multi-compress", title: "Compress many images", text: "Shrink several photos at once", group: "Image", keys: "compress many images", accept: "image/*", multiple: true, file: true, pick: "images", fields: [{ key: "quality", label: "Quality", kind: "range", value: "0.7" }] },
  { id: "border", title: "Add border", text: "Put a color border around a photo", group: "Image", keys: "border frame image", accept: "image/*", file: true, pick: "image", fields: [{ key: "size", label: "Border size in pixels", placeholder: "Size, like 24", kind: "number", value: "24" }, { key: "hex", label: "Border color", placeholder: "#C81E4A", value: "#C81E4A" }] },
  { id: "tone", title: "Brightness and contrast", text: "Lighten a photo or add contrast", group: "Image", keys: "brightness contrast image", accept: "image/*", file: true, pick: "image", fields: [{ key: "brightness", label: "Brightness", kind: "range", value: "110" }, { key: "contrast", label: "Contrast", kind: "range", value: "110" }] },
  { id: "ocr", title: "Image to text", text: "Read the words in a photo", group: "Image", keys: "ocr image text read", accept: "image/*", file: true, pick: "image", related: ["image-excel", "ai-ocr"] },
  { id: "palette", title: "Color palette", text: "Pick the main colors from a photo", group: "Image", keys: "palette colors image", accept: "image/*", file: true, pick: "image" },
  { id: "pixelate", title: "Pixelate image", text: "Turn a photo into large pixels", group: "Image", keys: "pixelate mosaic image", accept: "image/*", file: true, pick: "image", fields: [{ key: "size", label: "Pixel size", placeholder: "Size, like 12", kind: "number", value: "12" }] },
  { id: "image-text", title: "Add text to image", text: "Write a caption on a photo", group: "Image", keys: "text caption image", accept: "image/*", file: true, pick: "image", fields: [{ key: "mark", label: "Text to write", placeholder: "Your caption", value: "Keeply" }] },
  { id: "strip-meta", title: "Remove image metadata", text: "Save a photo without hidden details", group: "Image", keys: "metadata exif remove image", accept: "image/*", file: true, pick: "image" },

  { id: "video-mp3", title: "Video to MP3", text: "Save the sound from a video", group: "Video", keys: "video mp3 audio", accept: "video/*", file: true, pick: "video" },
  { id: "mp4-webm", title: "MP4 to WebM", text: "Convert a video to WebM", group: "Video", keys: "mp4 webm video", accept: "video/*", file: true, pick: "video" },
  { id: "video-compress", title: "Video compress", text: "Make a video file smaller", group: "Video", keys: "video compress shrink", accept: "video/*", file: true, pick: "video" },
  { id: "video-trim", title: "Trim video", text: "Keep only part of a video", group: "Video", keys: "trim cut video", accept: "video/*", file: true, pick: "video", fields: [{ key: "start", label: "Start second", placeholder: "Start, like 0", kind: "number", value: "0" }, { key: "end", label: "End second", placeholder: "End, like 8", kind: "number", value: "8" }] },
  { id: "video-mute", title: "Remove video audio", text: "Save a silent video", group: "Video", keys: "mute silent video", accept: "video/*", file: true, pick: "video" },
  { id: "extract-audio", title: "Extract audio", text: "Save audio from a video", group: "Video", keys: "extract audio video", accept: "video/*", file: true, pick: "video" },
  { id: "audio-convert", title: "Audio converter", text: "Turn audio into MP3 or WAV", group: "Video", keys: "audio convert mp3 wav", accept: "audio/*,video/*", file: true, pick: "audio", fields: [{ key: "format", label: "Output format", kind: "select", value: "mp3", options: [{ value: "mp3", label: "MP3" }, { value: "wav", label: "WAV" }] }] },
  { id: "audio-trim", title: "Trim audio", text: "Keep only part of an audio file", group: "Video", keys: "trim audio", accept: "audio/*", file: true, pick: "audio", fields: [{ key: "start", label: "Start second", placeholder: "Start, like 0", kind: "number", value: "0" }, { key: "end", label: "End second", placeholder: "End, like 8", kind: "number", value: "8" }] },
  { id: "voice-record", title: "Voice recorder", text: "Record your voice in the browser", group: "Video", keys: "voice record microphone", live: "voice" },
  { id: "screen-record", title: "Screen recorder", text: "Record your screen in the browser", group: "Video", keys: "screen record capture", live: "screen" },
  { id: "video-speed", title: "Video speed", text: "Make a video faster or slower", group: "Video", keys: "video speed faster slower", accept: "video/*", file: true, pick: "video", fields: [{ key: "speed", label: "Speed", kind: "select", value: "1.5", options: [{ value: "0.5", label: "0.5x" }, { value: "1.5", label: "1.5x" }, { value: "2", label: "2x" }] }] },
  { id: "gif-maker", title: "GIF maker", text: "Turn a short video into a GIF", group: "Video", keys: "gif video maker", accept: "video/*", file: true, pick: "video", fields: [{ key: "seconds", label: "Seconds to use", placeholder: "Seconds, like 3", kind: "number", value: "3" }] },

  { id: "json", title: "JSON formatter", text: "Clean up JSON text", group: "Developer", keys: "json format" },
  { id: "jwt", title: "JWT decoder", text: "Read the contents of a JWT", group: "Developer", keys: "jwt token decode", fields: [{ key: "text", label: "JWT token", placeholder: "Paste a JWT, like eyJhbGciOi...", kind: "area" }] },
  { id: "json-ts", title: "JSON to TypeScript", text: "Make a TypeScript type from JSON", group: "Developer", keys: "json typescript type", fields: [{ key: "text", label: "JSON text", placeholder: '{"name":"Keeply"}', kind: "area" }] },
  { id: "json-csv", title: "JSON to CSV", text: "Turn JSON rows into CSV", group: "Developer", keys: "json csv", fields: [{ key: "text", label: "JSON array", placeholder: '[{"name":"Keeply"}]', kind: "area" }] },
  { id: "csv-json", title: "CSV to JSON", text: "Turn CSV rows into JSON", group: "Developer", keys: "csv json", fields: [{ key: "text", label: "CSV text", placeholder: "name,city\nKeeply,Lahore", kind: "area" }] },
  { id: "uuid", title: "UUID generator", text: "Make a unique ID", group: "Developer", keys: "uuid guid unique" },
  { id: "hash", title: "Hash generator", text: "Make a SHA-256 hash", group: "Developer", keys: "hash sha256", fields: [{ key: "text", label: "Text to hash", placeholder: "Type the text to hash", kind: "area" }] },
  { id: "url-codec", title: "URL encoder", text: "Encode or decode a URL", group: "Developer", keys: "url encode decode", fields: [{ key: "text", label: "URL or text", placeholder: "https://example.com/a b", kind: "area" }, { key: "mode", label: "Action", kind: "select", value: "encode", options: [{ value: "encode", label: "Encode" }, { value: "decode", label: "Decode" }] }] },
  { id: "html-codec", title: "HTML encoder", text: "Encode or decode HTML text", group: "Developer", keys: "html encode decode", fields: [{ key: "text", label: "HTML or text", placeholder: "<b>Keeply</b>", kind: "area" }, { key: "mode", label: "Action", kind: "select", value: "encode", options: [{ value: "encode", label: "Encode" }, { value: "decode", label: "Decode" }] }] },
  { id: "regex", title: "Regex tester", text: "Test a pattern against text", group: "Developer", keys: "regex pattern test", fields: [{ key: "pattern", label: "Pattern", placeholder: "Pattern, like \\d+", value: "\\d+" }, { key: "text", label: "Text to test", placeholder: "Order 12 and 40", kind: "area" }] },
  { id: "markdown", title: "Markdown preview", text: "See Markdown as plain preview text", group: "Developer", keys: "markdown preview", fields: [{ key: "text", label: "Markdown text", placeholder: "# Title\n\nHello **Keeply**", kind: "area" }] },
  { id: "timestamp", title: "Timestamp converter", text: "Convert Unix time and dates", group: "Developer", keys: "timestamp unix date", fields: [{ key: "text", label: "Timestamp or date", placeholder: "1735171200 or 2026-12-26", value: "1735171200" }] },
  { id: "sql-format", title: "SQL formatter", text: "Clean up a SQL query", group: "Developer", keys: "sql format query", fields: [{ key: "text", label: "SQL query", placeholder: "select name from users where id=1", kind: "area" }] },
  { id: "css-min", title: "CSS minifier", text: "Shrink CSS text", group: "Developer", keys: "css minify", fields: [{ key: "text", label: "CSS text", placeholder: "body { color: red; }", kind: "area" }] },
  { id: "html-min", title: "HTML minifier", text: "Shrink HTML text", group: "Developer", keys: "html minify", fields: [{ key: "text", label: "HTML text", placeholder: "<div> Keeply </div>", kind: "area" }] },
  { id: "beautify", title: "Code beautifier", text: "Indent JSON, CSS, or JS text", group: "Developer", keys: "beautify indent code", fields: [{ key: "text", label: "Code text", placeholder: "function hi(){return 1}", kind: "area" }] },

  { id: "units", title: "Unit converter", text: "Length, weight, and temperature", group: "Calculators", keys: "unit convert km kg celsius" },
  { id: "age", title: "Age calculator", text: "Find age from a birth date", group: "Calculators", keys: "age birthday date" },
  { id: "percent", title: "Percentage", text: "Find a percent of a number", group: "Calculators", keys: "percent percentage" },
  { id: "tip", title: "Tip calculator", text: "Split a bill with tip", group: "Calculators", keys: "tip bill split" },
  { id: "bmi", title: "BMI", text: "Check body mass index", group: "Calculators", keys: "bmi weight height" },
  { id: "days", title: "Date difference", text: "Count days between two dates", group: "Calculators", keys: "date days difference" },
  { id: "emi", title: "EMI calculator", text: "Find a monthly loan payment", group: "Calculators", keys: "emi loan payment", fields: [{ key: "amount", label: "Loan amount", placeholder: "Amount, like 500000", kind: "number", value: "500000" }, { key: "rate", label: "Yearly interest %", placeholder: "Rate, like 12", kind: "number", value: "12" }, { key: "months", label: "Months", placeholder: "Months, like 24", kind: "number", value: "24" }] },
  { id: "loan", title: "Loan calculator", text: "See total loan payment and interest", group: "Calculators", keys: "loan interest total", fields: [{ key: "amount", label: "Loan amount", placeholder: "Amount, like 500000", kind: "number", value: "500000" }, { key: "rate", label: "Yearly interest %", placeholder: "Rate, like 12", kind: "number", value: "12" }, { key: "months", label: "Months", placeholder: "Months, like 24", kind: "number", value: "24" }] },
  { id: "discount", title: "Discount calculator", text: "Find the price after a discount", group: "Calculators", keys: "discount sale price", fields: [{ key: "amount", label: "Price", placeholder: "Price, like 2000", kind: "number", value: "2000" }, { key: "percent", label: "Discount %", placeholder: "Discount, like 15", kind: "number", value: "15" }] },
  { id: "gst", title: "GST calculator", text: "Add or remove GST from a price", group: "Calculators", keys: "gst tax price", fields: [{ key: "amount", label: "Amount", placeholder: "Amount, like 1000", kind: "number", value: "1000" }, { key: "percent", label: "GST %", placeholder: "GST, like 18", kind: "number", value: "18" }, { key: "mode", label: "Action", kind: "select", value: "add", options: [{ value: "add", label: "Add GST" }, { value: "remove", label: "Remove GST" }] }] },
  { id: "salary", title: "Salary calculator", text: "Split yearly pay into monthly pay", group: "Calculators", keys: "salary monthly yearly", fields: [{ key: "amount", label: "Yearly salary", placeholder: "Yearly pay, like 1200000", kind: "number", value: "1200000" }] },
  { id: "currency", title: "Currency converter", text: "Convert money with latest rates", group: "Calculators", keys: "currency money exchange", fields: [{ key: "amount", label: "Amount", placeholder: "Amount, like 100", kind: "number", value: "100" }, { key: "from", label: "From currency", placeholder: "USD", value: "USD" }, { key: "to", label: "To currency", placeholder: "PKR", value: "PKR" }] },
  { id: "scientific", title: "Scientific calculator", text: "Calculate a math expression", group: "Calculators", keys: "scientific calculator math", live: "calc", fields: [{ key: "text", label: "Expression", placeholder: "Expression, like (12+8)*3", value: "(12+8)*3" }] },

  { id: "words", title: "Word count", text: "Count words and characters", group: "Text", keys: "word count character text" },
  { id: "case", title: "Case converter", text: "Upper, lower, or title case", group: "Text", keys: "case upper lower title" },
  { id: "slug", title: "Slug maker", text: "Turn a title into a web slug", group: "Text", keys: "slug url title" },
  { id: "clean", title: "Clean text", text: "Remove extra spaces and blank lines", group: "Text", keys: "clean spaces text" },
  { id: "color", title: "Color converter", text: "Turn HEX into RGB", group: "Text", keys: "color hex rgb" },

  { id: "password", title: "Password maker", text: "Make a strong password", group: "Security", keys: "password generate" },
  { id: "base64", title: "Base64", text: "Encode or decode text", group: "Security", keys: "base64 encode decode" },

  { id: "qr", title: "QR code", text: "Turn a link or text into a QR", group: "Daily", keys: "qr code link" },
  { id: "qr-scan", title: "QR scanner", text: "Read a QR code with the camera", group: "Daily", keys: "qr scan camera", live: "scan" },
  { id: "random", title: "Random number", text: "Pick a random number in a range", group: "Daily", keys: "random number", fields: [{ key: "min", label: "Smallest number", placeholder: "Min, like 1", kind: "number", value: "1" }, { key: "max", label: "Largest number", placeholder: "Max, like 100", kind: "number", value: "100" }] },
  { id: "dice", title: "Dice roller", text: "Roll one or more dice", group: "Daily", keys: "dice roll", fields: [{ key: "count", label: "How many dice", placeholder: "Dice, like 2", kind: "number", value: "2" }, { key: "sides", label: "Sides on each die", placeholder: "Sides, like 6", kind: "number", value: "6" }] },
  { id: "coin", title: "Coin flip", text: "Flip heads or tails", group: "Daily", keys: "coin flip heads tails" },
  { id: "stopwatch", title: "Stopwatch", text: "Time something as it happens", group: "Daily", keys: "stopwatch timer", live: "stopwatch" },
  { id: "countdown", title: "Countdown timer", text: "Count down from a set time", group: "Daily", keys: "countdown timer", live: "countdown", fields: [{ key: "seconds", label: "Seconds", placeholder: "Seconds, like 60", kind: "number", value: "60" }] },

  { id: "ai-bg", title: "AI background remover", text: "Cut out a photo background", group: "AI", keys: "ai background remove", accept: "image/*", file: true, pick: "image", plus: true },
  { id: "ai-upscale", title: "AI image upscaler", text: "Make a photo larger and clearer", group: "AI", keys: "ai upscale enlarge", accept: "image/*", file: true, pick: "image", plus: true },
  { id: "ai-ocr", title: "AI image to text", text: "Read text from a photo", group: "AI", keys: "ai ocr image text", accept: "image/*", file: true, pick: "image", plus: true },
  { id: "ai-summarize", title: "AI text summarizer", text: "Shorten a long note", group: "AI", keys: "ai summarize text", plus: true, fields: [{ key: "text", label: "Text to summarize", placeholder: "Paste the text to summarize", kind: "area" }] },
  { id: "ai-pdf-summary", title: "AI PDF summarizer", text: "Summarize the text in a PDF", group: "AI", keys: "ai pdf summarize", accept: "application/pdf", file: true, pick: "PDF", plus: true },
  { id: "ai-grammar", title: "AI grammar fixer", text: "Fix grammar in your text", group: "AI", keys: "ai grammar fix", plus: true, fields: [{ key: "text", label: "Text to fix", placeholder: "Paste the text to fix", kind: "area" }] },
  { id: "ai-notes", title: "AI note generator", text: "Turn text into short study notes", group: "AI", keys: "ai notes generate", plus: true, fields: [{ key: "text", label: "Text for notes", placeholder: "Paste the text for notes", kind: "area" }] },
  { id: "ai-describe", title: "AI image description", text: "Describe what is in a photo", group: "AI", keys: "ai image describe", accept: "image/*", file: true, pick: "image", plus: true },
];

export function findTool(id: string) {
  return TOOLS.find((tool) => tool.id === id);
}

export function relatedTools(id: string) {
  const tool = findTool(id);
  if (!tool) return [];
  const picked = (tool.related || []).map((item) => findTool(item)).filter((item): item is ToolItem => Boolean(item));
  if (picked.length) return picked.slice(0, 4);
  return TOOLS.filter((item) => item.group === tool.group && item.id !== tool.id).slice(0, 4);
}
