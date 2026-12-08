import type { SupabaseClient } from "@supabase/supabase-js";
import { adminDb } from "./supabase-server";
import { priceLines } from "./order";
import { stripeEnabled } from "./stripe";
import { notify } from "./notify";
type Priced = Exclude<ReturnType<typeof priceLines>, { error: string }>;
// Writes order + configurations + items as the signed-in customer (RLS applies). Shared by checkout and reorder.
export async function placeOrder(sb: SupabaseClient, userId: string, res: Priced, opts: { designIds?: (string | null)[]; reorderOf?: string } = {}) {
  const { data: order, error: oe } = await sb.from("orders").insert({ customer_id: userId, status: "order", subtotal: res.subtotal, tax: res.tax, total: res.total, reorder_of: opts.reorderOf ?? null }).select("id,order_no").single();
  if (oe || !order) return { error: "Could not create the order. Please try again." };
  try {
    for (const [i, { line, product, q }] of res.priced.entries()) {
      if (!q.ok) continue;
      const { data: cfg, error: ce } = await sb.from("configurations").insert({ product_id: product.id, width_mm: line.width_mm, height_mm: line.height_mm, material: line.material, orientation: line.orientation, quantity: line.quantity }).select("id").single();
      if (ce || !cfg) throw ce;
      const { error: ie } = await sb.from("order_items").insert({ order_id: order.id, product_id: product.id, configuration_id: cfg.id, design_id: opts.designIds?.[i] ?? null, unit_price: q.unitPrice, discount_pct: q.discountPct, line_total: q.total });
      if (ie) throw ie;
    }
  } catch { return { error: "Could not save your order lines. Please try again." }; } // known gap: partial order may need admin cleanup
  // Demo checkout: recorded as PENDING, never marked paid without a real gateway confirmation.
  if (!stripeEnabled()) await adminDb()?.from("payments").insert({ order_id: order.id, provider: "demo", amount: res.total, status: "pending" });
  await notify(sb, userId, order.id, "order_placed", `Order #${order.order_no} received. We will send your first proof soon.`);
  return { id: order.id as string, order_no: order.order_no as number, total: res.total };
}
