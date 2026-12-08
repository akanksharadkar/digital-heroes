import { NextResponse } from "next/server";
import { serverDb } from "@/lib/supabase-server";
import { priceLines, Line } from "@/lib/order";
import { placeOrder } from "@/lib/place-order";
import { stripeEnabled, startStripeCheckout } from "@/lib/stripe";
// Prices are recomputed from database values; the client's numbers are ignored.
export async function POST(req: Request) {
  const sb = serverDb();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to place an order." }, { status: 401 });
  const body = await req.json().catch(() => null);
  const lines: Line[] = Array.isArray(body?.items) ? body.items.slice(0, 50) : [];
  if (!lines.length) return NextResponse.json({ error: "Your cart is empty." }, { status: 400 });
  const { data: prods } = await sb.from("products").select("*").in("slug", [...new Set(lines.map((l) => l.slug))]).eq("active", true);
  const res = priceLines(lines, Object.fromEntries((prods ?? []).map((p: any) => [p.slug, p])));
  if ("error" in res) return NextResponse.json({ error: res.error }, { status: 400 });
  const dids = [...new Set(lines.map((l) => l.design_id).filter(Boolean))] as string[];
  if (dids.length) { const { data: d } = await sb.from("saved_designs").select("id").in("id", dids).eq("customer_id", user.id); if ((d?.length ?? 0) !== dids.length) return NextResponse.json({ error: "A saved design in your cart was not found." }, { status: 400 }); }
  const out = await placeOrder(sb, user.id, res, { designIds: lines.map((l) => l.design_id ?? null) });
  if ("error" in out) return NextResponse.json(out, { status: 500 });
  if (stripeEnabled()) { // real payment: redirect to Stripe Checkout; "paid" is set only by the signed webhook
    const s = await startStripeCheckout(sb, out.id, new URL(req.url).origin).catch(() => ({ error: "Payment provider error." }));
    if ("url" in s) return NextResponse.json({ order_no: out.order_no, total: out.total, payment: "stripe", url: s.url });
    return NextResponse.json({ order_no: out.order_no, total: out.total, payment: "pending", note: "Order saved. Open it under My orders and press Pay now." });
  }
  return NextResponse.json({ order_no: out.order_no, total: out.total, payment: "pending" });
}
