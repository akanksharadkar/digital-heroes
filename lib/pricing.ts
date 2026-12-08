// Pure pricing engine: shared by the live calculator (client) and checkout (server re-computes, never trusts client).
export type Tier = { min_qty: number; pct: number };
export type Material = { key: string; label: string; multiplier: number };
export type PricedProduct = {
  min_w_mm: number; max_w_mm: number; min_h_mm: number; max_h_mm: number;
  materials: Material[]; base_rate_per_sqcm: number; min_unit_price: number;
  setup_fee: number; discount_tiers: Tier[]; tax_rate: number;
};
export type Selection = { width_mm: number; height_mm: number; material: string; quantity: number };
export type Quote = {
  ok: true; unitBase: number; discountPct: number; unitPrice: number;
  setupFee: number; total: number; taxIncluded: number; nextTier: Tier | null;
} | { ok: false; error: string };

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export function quote(p: PricedProduct, s: Selection): Quote {
  if (!Number.isInteger(s.quantity) || s.quantity < 1) return { ok: false, error: "Quantity must be a whole number of at least 1." };
  if (s.width_mm < p.min_w_mm || s.width_mm > p.max_w_mm) return { ok: false, error: `Width must be ${p.min_w_mm}–${p.max_w_mm} mm.` };
  if (s.height_mm < p.min_h_mm || s.height_mm > p.max_h_mm) return { ok: false, error: `Height must be ${p.min_h_mm}–${p.max_h_mm} mm.` };
  const m = p.materials.find((x) => x.key === s.material);
  if (!m) return { ok: false, error: "Choose a material." };
  const areaCm2 = (s.width_mm * s.height_mm) / 100;
  const unitBase = r2(Math.max(p.min_unit_price, areaCm2 * p.base_rate_per_sqcm * m.multiplier));
  const tiers = [...p.discount_tiers].sort((a, b) => a.min_qty - b.min_qty);
  const hit = tiers.filter((t) => s.quantity >= t.min_qty).pop();
  const discountPct = hit?.pct ?? 0;
  const unitPrice = r2(unitBase * (1 - discountPct / 100));
  const total = r2(unitPrice * s.quantity + p.setup_fee); // VAT-inclusive
  const taxIncluded = r2(total - total / (1 + p.tax_rate / 100));
  const nextTier = tiers.find((t) => t.min_qty > s.quantity) ?? null;
  return { ok: true, unitBase, discountPct, unitPrice, setupFee: p.setup_fee, total, taxIncluded, nextTier };
}
