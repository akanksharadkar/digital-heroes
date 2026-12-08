import { quote, PricedProduct } from "./pricing";
export type Line = { slug: string; width_mm: number; height_mm: number; material: string; orientation: string; quantity: number; design_id?: string };
// Re-prices every line from database values. Client-supplied prices are never trusted.
export function priceLines(lines: Line[], products: Record<string, PricedProduct & { id: string }>) {
  let total = 0, tax = 0; const priced = [];
  for (const l of lines) {
    const p = products[l.slug]; if (!p) return { error: `Unknown product: ${l.slug}` };
    if (!["landscape", "portrait"].includes(l.orientation)) return { error: "Invalid orientation." };
    const q = quote(p, l); if (!q.ok) return { error: q.error };
    total += q.total; tax += q.taxIncluded; priced.push({ line: l, product: p, q });
  }
  const r = (n: number) => Math.round(n * 100) / 100;
  return { priced, total: r(total), tax: r(tax), subtotal: r(total - tax) };
}
