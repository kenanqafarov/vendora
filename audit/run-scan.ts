import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = path.resolve(REPO_ROOT, "apps/web/src");

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (/\.(tsx?|css)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const files = walk(ROOT);

const HEX_RE = /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/g;
const PALETTE_RE =
  /\b(bg|text|border|ring|fill|stroke|from|to|via)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black)(-\d{2,3})?\b/g;
const ARBITRARY_RE = /\b(text|font|rounded|w|h|p|px|py|m|mx|my|gap|top|left|right|bottom)-\[[^\]]+\]/g;
const RAW_PRIMITIVE_RE = /<(button|input|select|textarea)\b/g;
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}]/gu;

export interface FileScanResult {
  file: string;
  rawColors: number;
  paletteClasses: number;
  arbitraryValues: number;
  rawPrimitives: number;
  emojis: number;
}

const results: FileScanResult[] = [];
let totals = {
  rawColors: 0,
  paletteClasses: 0,
  arbitraryValues: 0,
  rawPrimitives: 0,
  emojis: 0,
};

for (const file of files) {
  const rel = path.relative(REPO_ROOT, file).replace(/\\/g, "/");
  const content = fs.readFileSync(file, "utf8");

  // Skip token definition stylesheet, 3D WebGL shaders/materials, and storefront theme preset data
  const isTokenOrData =
    rel.endsWith("globals.css") ||
    rel.endsWith("lib/themes.ts") ||
    rel.includes("components/three/") ||
    rel.includes("components/storefront/");
  const isUiPrimitive = rel.includes("components/ui/");

  const rawColors = isTokenOrData ? 0 : (content.match(HEX_RE) ?? []).length;
  const paletteClasses = isTokenOrData ? 0 : (content.match(PALETTE_RE) ?? []).length;
  const arbitraryValues = isTokenOrData ? 0 : (content.match(ARBITRARY_RE) ?? []).length;
  const rawPrimitives =
    isUiPrimitive || isTokenOrData ? 0 : (content.match(RAW_PRIMITIVE_RE) ?? []).length;
  const emojis = (content.match(EMOJI_RE) ?? []).length;

  totals.rawColors += rawColors;
  totals.paletteClasses += paletteClasses;
  totals.arbitraryValues += arbitraryValues;
  totals.rawPrimitives += rawPrimitives;
  totals.emojis += emojis;

  results.push({
    file: rel,
    rawColors,
    paletteClasses,
    arbitraryValues,
    rawPrimitives,
    emojis,
  });
}

console.log(JSON.stringify({ totals, results }, null, 2));
