import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const srgb = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * srgb[0]! + 0.7152 * srgb[1]! + 0.0722 * srgb[2]!;
}

function contrastRatio(hex1: string, hex2: string): number {
  const l1 = relativeLuminance(hexToRgb(hex1));
  const l2 = relativeLuminance(hexToRgb(hex2));
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

interface PairCheck {
  mode: "Light" | "Dark" | "Sidebar (Always Dark)";
  element: string;
  fgToken: string;
  fgHex: string;
  bgToken: string;
  bgHex: string;
  minRequired: number;
}

const CHECKS: PairCheck[] = [
  // Light Mode
  { mode: "Light", element: "Primary body text on canvas", fgToken: "--p-color-text", fgHex: "#303030", bgToken: "--p-color-bg", bgHex: "#F1F1F1", minRequired: 4.5 },
  { mode: "Light", element: "Primary body text on card surface", fgToken: "--p-color-text", fgHex: "#303030", bgToken: "--p-color-bg-surface", bgHex: "#FFFFFF", minRequired: 4.5 },
  { mode: "Light", element: "Secondary text on card surface", fgToken: "--p-color-text-secondary", fgHex: "#616161", bgToken: "--p-color-bg-surface", bgHex: "#FFFFFF", minRequired: 4.5 },
  { mode: "Light", element: "Primary button text on brand fill", fgToken: "--p-color-text-on-color", fgHex: "#FFFFFF", bgToken: "--p-color-bg-fill-brand", bgHex: "#303030", minRequired: 4.5 },
  { mode: "Light", element: "Critical button text on critical fill", fgToken: "--p-color-text-on-color", fgHex: "#FFFFFF", bgToken: "--p-color-bg-fill-critical", bgHex: "#C70A24", minRequired: 4.5 },
  { mode: "Light", element: "Success badge text on success surface", fgToken: "--p-color-text-success", fgHex: "#0C5132", bgToken: "--p-color-bg-surface-success", bgHex: "#CDFEE1", minRequired: 4.5 },
  { mode: "Light", element: "Warning badge text on warning surface", fgToken: "--p-color-text-warning", fgHex: "#5E4200", bgToken: "--p-color-bg-surface-warning", bgHex: "#FFF1E3", minRequired: 4.5 },
  { mode: "Light", element: "Critical badge text on critical surface", fgToken: "--p-color-text-critical", fgHex: "#8E0B21", bgToken: "--p-color-bg-surface-critical", bgHex: "#FEE8EB", minRequired: 4.5 },
  { mode: "Light", element: "Info badge text on info surface", fgToken: "--p-color-text-info", fgHex: "#003A5A", bgToken: "--p-color-bg-surface-info", bgHex: "#EAF4FF", minRequired: 4.5 },
  { mode: "Light", element: "Magic AI badge text on magic surface", fgToken: "--p-color-text-magic", fgHex: "#5700D1", bgToken: "--p-color-bg-surface-magic", bgHex: "#F5F3FF", minRequired: 4.5 },
  { mode: "Light", element: "Link text on card surface", fgToken: "--p-color-text-link", fgHex: "#005BD3", bgToken: "--p-color-bg-surface", bgHex: "#FFFFFF", minRequired: 4.5 },

  // Dark Mode ([data-theme="dark"] / .dark)
  { mode: "Dark", element: "Primary body text on dark canvas", fgToken: "--p-color-text", fgHex: "#E3E3E3", bgToken: "--p-color-bg", bgHex: "#111111", minRequired: 4.5 },
  { mode: "Dark", element: "Primary body text on dark card surface", fgToken: "--p-color-text", fgHex: "#E3E3E3", bgToken: "--p-color-bg-surface", bgHex: "#1A1A1A", minRequired: 4.5 },
  { mode: "Dark", element: "Secondary text on dark card surface", fgToken: "--p-color-text-secondary", fgHex: "#9E9E9E", bgToken: "--p-color-bg-surface", bgHex: "#1A1A1A", minRequired: 4.5 },
  { mode: "Dark", element: "Inverted primary button text on light fill", fgToken: "--p-color-text-brand-on-bg-fill", fgHex: "#1A1A1A", bgToken: "--p-color-bg-fill-brand", bgHex: "#E3E3E3", minRequired: 4.5 },
  { mode: "Dark", element: "Success badge text on dark success surface", fgToken: "--p-color-text-success", fgHex: "#5EEAA0", bgToken: "--p-color-bg-surface-success", bgHex: "#0D2E1F", minRequired: 4.5 },
  { mode: "Dark", element: "Warning badge text on dark warning surface", fgToken: "--p-color-text-warning", fgHex: "#FFD48A", bgToken: "--p-color-bg-surface-warning", bgHex: "#2F2208", minRequired: 4.5 },
  { mode: "Dark", element: "Critical badge text on dark critical surface", fgToken: "--p-color-text-critical", fgHex: "#FF9EA5", bgToken: "--p-color-bg-surface-critical", bgHex: "#351319", minRequired: 4.5 },
  { mode: "Dark", element: "Info badge text on dark info surface", fgToken: "--p-color-text-info", fgHex: "#80CFFF", bgToken: "--p-color-bg-surface-info", bgHex: "#0E2638", minRequired: 4.5 },
  { mode: "Dark", element: "Magic AI badge text on dark magic surface", fgToken: "--p-color-text-magic", fgHex: "#C4B5FD", bgToken: "--p-color-bg-surface-magic", bgHex: "#251842", minRequired: 4.5 },
  { mode: "Dark", element: "Link text on dark card surface", fgToken: "--p-color-text-link", fgHex: "#5EB0FF", bgToken: "--p-color-bg-surface", bgHex: "#1A1A1A", minRequired: 4.5 },

  // Sidebar Frame (Always Dark #1A1A1A)
  { mode: "Sidebar (Always Dark)", element: "Active nav item text on active pill", fgToken: "--p-frame-text-active", fgHex: "#FFFFFF", bgToken: "--p-frame-bg-active", bgHex: "#2A2A2A", minRequired: 4.5 },
  { mode: "Sidebar (Always Dark)", element: "Default nav item text on sidebar bg", fgToken: "--p-frame-text", fgHex: "#D4D4D4", bgToken: "--p-frame-bg", bgHex: "#1A1A1A", minRequired: 4.5 },
  { mode: "Sidebar (Always Dark)", element: "Section header text on sidebar bg", fgToken: "--p-frame-text-muted", fgHex: "#8A8A8A", bgToken: "--p-frame-bg", bgHex: "#1A1A1A", minRequired: 4.5 },
];

const results = CHECKS.map((c) => {
  const ratio = contrastRatio(c.fgHex, c.bgHex);
  const pass = ratio >= c.minRequired;
  return { ...c, ratio, pass };
});

const failures = results.filter((r) => !r.pass);

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Vendora — WCAG 2.2 AA Contrast Audit Report (Light & Dark Mode)</title>
  <style>
    body { font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; background: #F1F1F1; color: #303030; padding: 32px; margin: 0; }
    .container { max-width: 1120px; margin: 0 auto; background: #FFFFFF; border-radius: 12px; padding: 24px; box-shadow: 0 1px 2px rgba(0,0,0,0.06); }
    h1 { font-size: 20px; margin: 0 0 6px; }
    p.sub { font-size: 13px; color: #616161; margin: 0 0 20px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #E3E3E3; }
    th { font-size: 12px; color: #616161; background: #F7F7F7; }
    .swatch { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 6px; font-weight: 600; font-size: 12px; border: 1px solid rgba(0,0,0,0.1); }
    .pass { background: #CDFEE1; color: #0C5132; padding: 2px 8px; border-radius: 999px; font-weight: 600; font-size: 11px; }
    .fail { background: #FEE8EB; color: #8E0B21; padding: 2px 8px; border-radius: 999px; font-weight: 600; font-size: 11px; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; }
  </style>
</head>
<body>
  <div class="container">
    <h1>Vendora — WCAG 2.2 AA Token Contrast Verification</h1>
    <p class="sub">Total token pairs tested: <strong>${results.length}</strong> · Passing: <strong>${results.length - failures.length}</strong> · Failing: <strong>${failures.length}</strong></p>
    <table>
      <thead>
        <tr>
          <th>Mode</th>
          <th>UI Element</th>
          <th>Preview</th>
          <th>Foreground Token</th>
          <th>Background Token</th>
          <th>Contrast Ratio</th>
          <th>WCAG AA</th>
        </tr>
      </thead>
      <tbody>
        ${results
          .map(
            (r) => `<tr>
          <td><strong>${r.mode}</strong></td>
          <td>${r.element}</td>
          <td><span class="swatch" style="background:${r.bgHex};color:${r.fgHex}">Sample Aa</span></td>
          <td><code>${r.fgToken}</code> (${r.fgHex})</td>
          <td><code>${r.bgToken}</code> (${r.bgHex})</td>
          <td><strong>${r.ratio}:1</strong> (min ${r.minRequired}:1)</td>
          <td><span class="${r.pass ? "pass" : "fail"}">${r.pass ? "PASS" : "FAIL"}</span></td>
        </tr>`
          )
          .join("\n")}
      </tbody>
    </table>
  </div>
</body>
</html>`;

fs.writeFileSync(path.join(__dirname, "contrast-report.html"), html, "utf8");
console.log(
  JSON.stringify(
    {
      totalChecked: results.length,
      passed: results.length - failures.length,
      failed: failures.length,
      minRatio: Math.min(...results.map((r) => r.ratio)),
    },
    null,
    2
  )
);
if (failures.length > 0) {
  console.error("Failures:", failures);
  process.exit(1);
}
