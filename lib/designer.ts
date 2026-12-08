// Designer geometry + SVG renderer. SAME code draws the browser preview and the server print files,
// so what the customer approves is what gets printed. Units: millimetres, origin = top-left of trim box.
export type El = { id: string; type: "text" | "image"; x: number; y: number; w: number; h: number; rot: number; text?: string; font?: string; size?: number; color?: string; tracking?: number; src?: string; fit?: boolean; minSize?: number };
export type Design = { elements: El[] };
export type Area = { x: number; y: number; w: number; h: number }; // % of the trim box
// Only generic families so server-side rendering matches the preview (limitation: no custom web fonts).
export const FONTS: Record<string, string> = { Sans: "Helvetica, Arial, sans-serif", Serif: "Georgia, 'Times New Roman', serif", Mono: "'Courier New', monospace" };
const GLYPH = 0.58; // average glyph width / font size (estimate)
export const areaMm = (a: Area, W: number, H: number): Area => ({ x: (a.x / 100) * W, y: (a.y / 100) * H, w: (a.w / 100) * W, h: (a.h / 100) * H });
export const textWidth = (t: string, size: number, tracking = 0) => t.length * size * GLYPH + Math.max(0, t.length - 1) * tracking;
// Shrink-to-fit: largest font size <= max that fits boxW (respecting tracking), never below min.
export function fitFont(text: string, boxW: number, max: number, min: number, tracking = 0) {
  const n = Math.max(1, text.length), s = (boxW - (n - 1) * tracking) / (n * GLYPH);
  return Math.round(Math.max(min, Math.min(max, s)) * 100) / 100;
}
const bounds = (e: El) => { const r = (e.rot * Math.PI) / 180, c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r)); return { hx: (e.w / 2) * c + (e.h / 2) * s, hy: (e.w / 2) * s + (e.h / 2) * c }; };
// Print-area restriction: keeps the whole (rotated) element inside the area, shrinking it if it is too big.
export function clampElement(e: El, a: Area): El {
  const el = { ...e }; el.rot = Math.max(-180, Math.min(180, Number(el.rot) || 0));
  if (el.type === "text") { el.size = Math.max(1, el.size ?? 8); if (!el.fit) el.w = Math.max(1, textWidth(el.text ?? "", el.size, el.tracking ?? 0)); el.h = el.size * 1.2; }
  const b = bounds(el), k = Math.min(1, a.w / (2 * b.hx), a.h / (2 * b.hy));
  if (k < 1) { el.w *= k; el.h *= k; if (el.size) el.size *= k; }
  const b2 = bounds(el);
  el.x = Math.min(a.x + a.w - b2.hx, Math.max(a.x + b2.hx, el.x)); el.y = Math.min(a.y + a.h - b2.hy, Math.max(a.y + b2.hy, el.y));
  return el;
}
export function hitTest(els: El[], px: number, py: number): El | null {
  for (const e of [...els].reverse()) { const r = (-e.rot * Math.PI) / 180, dx = px - e.x, dy = py - e.y, rx = dx * Math.cos(r) - dy * Math.sin(r), ry = dx * Math.sin(r) + dy * Math.cos(r); if (Math.abs(rx) <= e.w / 2 && Math.abs(ry) <= e.h / 2) return e; }
  return null;
}
const esc = (s: string) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]!));
export function renderSvg(d: Design, o: { W: number; H: number; bleed: number; area: Area; guides?: boolean; vars?: Record<string, string>; px?: number }) {
  const { W, H, bleed: b } = o, a = areaMm(o.area, W, H), sub = (t: string) => (o.vars ? t.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => o.vars![k] ?? "") : t);
  const els = d.elements.map((e) => {
    const tr = `translate(${e.x} ${e.y}) rotate(${e.rot})`;
    if (e.type === "image") return `<image xlink:href="${esc(e.src ?? "")}" x="${-e.w / 2}" y="${-e.h / 2}" width="${e.w}" height="${e.h}" preserveAspectRatio="xMidYMid meet" transform="${tr}"/>`;
    const t = sub(e.text ?? ""), size = e.fit ? fitFont(t, e.w, e.size ?? 8, e.minSize ?? 2, e.tracking ?? 0) : e.size ?? 8;
    return `<text transform="${tr}" text-anchor="middle" dominant-baseline="central" font-family="${esc(FONTS[e.font ?? "Sans"] ?? FONTS.Sans)}" font-size="${size}" letter-spacing="${e.tracking ?? 0}" fill="${esc(e.color ?? "#000000")}">${esc(t)}</text>`;
  }).join("");
  const dim = o.px ? ` width="${o.px}" height="${Math.round((o.px * (H + 2 * b)) / (W + 2 * b))}"` : "";
  const g = o.guides ? `<rect x="0" y="0" width="${W}" height="${H}" fill="none" stroke="#c0392b" stroke-width="0.3" stroke-dasharray="2 1"/><rect x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}" fill="none" stroke="#1E7A5A" stroke-width="0.3" stroke-dasharray="1 1"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${-b} ${-b} ${W + 2 * b} ${H + 2 * b}"${dim}><rect x="${-b}" y="${-b}" width="${W + 2 * b}" height="${H + 2 * b}" fill="#ffffff"/><defs><clipPath id="pa"><rect x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}"/></clipPath></defs><g clip-path="url(#pa)">${els}</g>${g}</svg>`;
}
