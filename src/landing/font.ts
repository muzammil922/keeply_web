/** The display face Next loaded, so the wall and the letter molds use the same letters as the page. */
export function face() {
  if (typeof document === "undefined") return "Bagel Fat One";
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--font-display").split(",")[0]?.replace(/['"]/g, "").trim();
  return raw || "Bagel Fat One";
}
