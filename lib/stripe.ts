import Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminDb } from "./supabase-server";
export const stripeEnabled = () => !!process.env.STRIPE_SECRET_KEY && !!adminDb();
export const stripeClient = () => new Stripe(process.env.STRIPE_SECRET_KEY!);
// Creates a hosted Stripe Checkout session for an order the signed-in customer owns (RLS). Payment is marked paid ONLY by the webhook.
export async function startStripeCheckout(sb: SupabaseClient, orderId: string, origin: string) {
  const admin = adminDb(); if (!process.env.STRIPE_SECRET_KEY || !admin) return { error: "Online payment is not configured." };
  const { data: o } = await sb.from("orders").select("id,order_no,total,payments(status)").eq("id", orderId).maybeSingle();
  if (!o) return { error: "Order not found." };
  if (o.payments?.some((p: any) => p.status === "paid")) return { error: "This order is already paid." };
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? origin;
  const s = await stripeClient().checkout.sessions.create({ mode: "payment", client_reference_id: o.id, metadata: { order_id: o.id },
    line_items: [{ quantity: 1, price_data: { currency: "inr", unit_amount: Math.round(Number(o.total) * 100), product_data: { name: `Digital Heroes order #${o.order_no} (GST included)` } } }],
    success_url: `${base}/account/orders/${o.id}?pay=returned`, cancel_url: `${base}/account/orders/${o.id}?pay=cancelled` });
  const { data: ex } = await admin.from("payments").select("id").eq("order_id", o.id).neq("status", "paid").limit(1);
  if (ex?.length) await admin.from("payments").update({ provider: "stripe", provider_ref: s.id }).eq("id", ex[0].id);
  else await admin.from("payments").insert({ order_id: o.id, provider: "stripe", provider_ref: s.id, amount: o.total, status: "pending" });
  return { url: s.url as string };
}
