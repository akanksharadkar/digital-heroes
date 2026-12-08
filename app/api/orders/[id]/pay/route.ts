import { NextResponse } from "next/server";
import { serverDb } from "@/lib/supabase-server";
import { startStripeCheckout } from "@/lib/stripe";
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const sb = serverDb(); const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const r = await startStripeCheckout(sb, params.id, new URL(req.url).origin).catch(() => ({ error: "Payment provider error. Please try again." }));
  return "error" in r ? NextResponse.json(r, { status: 400 }) : NextResponse.json(r);
}
