import { NextResponse } from "next/server";
import { stripeClient } from "@/lib/stripe";
import { adminDb } from "@/lib/supabase-server";
import { notify } from "@/lib/notify";
export const runtime = "nodejs";
// The ONLY place a payment becomes "paid": a signature-verified event from Stripe.
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET, admin = adminDb();
  if (!process.env.STRIPE_SECRET_KEY || !secret || !admin) return NextResponse.json({ error: "Not configured" }, { status: 503 });
  let ev; try { ev = stripeClient().webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature") ?? "", secret); } catch { return NextResponse.json({ error: "Bad signature" }, { status: 400 }); }
  if (ev.type === "checkout.session.completed") {
    const s: any = ev.data.object;
    if (s.payment_status === "paid") {
      const { data } = await admin.from("payments").update({ status: "paid" }).eq("provider_ref", s.id).neq("status", "paid").select("order_id").maybeSingle();
      if (data) { const { data: o } = await admin.from("orders").select("customer_id,order_no").eq("id", data.order_id).single(); if (o) await notify(admin, o.customer_id, data.order_id, "payment_received", `Payment received for order #${o.order_no}. Thank you!`); }
    }
  }
  return NextResponse.json({ received: true });
}
