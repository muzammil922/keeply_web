import fs from "node:fs";
import path from "node:path";

const dir = path.join(import.meta.dirname, "styles");
const order = ["base.css", "skin.css", "controls.css", "nav.css", "hero.css", "who.css", "day.css", "team.css", "boss.css", "questions.css", "get.css"];

function splitSelectors(selector) {
  const parts = [];
  let current = "";
  let depth = 0;
  for (const ch of selector) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) {
      parts.push(current);
      current = "";
    } else current += ch;
  }
  parts.push(current);
  return parts;
}

function prefixSelector(selector) {
  return splitSelectors(selector)
    .map((part) => {
      const s = part.trim();
      if (!s) return s;
      if (s.startsWith(":root")) return s.replace(":root", "html.landing");
      if (s === "html" || s.startsWith("html:") || s.startsWith("html.") || s.startsWith("html ")) return s.replace(/^html/, "html.landing");
      if (s === "body" || s.startsWith("body")) return `html.landing ${s}`;
      return `html.landing ${s}`;
    })
    .join(", ");
}

function scope(css) {
  let out = "";
  let i = 0;
  while (i < css.length) {
    while (i < css.length && /\s/.test(css[i])) {
      out += css[i];
      i++;
    }
    if (i >= css.length) break;
    if (css[i] === "@") {
      const brace = css.indexOf("{", i);
      const semi = css.indexOf(";", i);
      if (brace === -1 || (semi !== -1 && semi < brace)) {
        out += css.slice(i, semi + 1);
        i = semi + 1;
        continue;
      }
      const header = css.slice(i, brace).trim();
      let depth = 0;
      let j = brace;
      for (; j < css.length; j++) {
        if (css[j] === "{") depth++;
        else if (css[j] === "}") {
          depth--;
          if (depth === 0) {
            j++;
            break;
          }
        }
      }
      const inner = css.slice(brace + 1, j - 1);
      if (header.startsWith("@keyframes") || header.startsWith("@property") || header.startsWith("@font-face")) out += css.slice(i, j);
      else out += `${header}{${scope(inner)}}`;
      i = j;
      continue;
    }
    const brace = css.indexOf("{", i);
    if (brace === -1) {
      out += css.slice(i);
      break;
    }
    const selector = css.slice(i, brace);
    let depth = 0;
    let j = brace;
    for (; j < css.length; j++) {
      if (css[j] === "{") depth++;
      else if (css[j] === "}") {
        depth--;
        if (depth === 0) {
          j++;
          break;
        }
      }
    }
    out += `${prefixSelector(selector)}{${css.slice(brace + 1, j - 1)}}`;
    i = j;
  }
  return out;
}

const css = order
  .map((file) => fs.readFileSync(path.join(dir, file), "utf8"))
  .join("\n")
  .replace(/\/\*[\s\S]*?\*\//g, "");
fs.writeFileSync(path.join(import.meta.dirname, "landing.css"), scope(css));
console.log("wrote landing.css");
