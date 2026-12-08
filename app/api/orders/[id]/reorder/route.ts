import { NextResponse } from "next/server";
import { serverDb } from "@/lib/supabase-server";
import { priceLines } from "@/lib/order";
import { placeOrder } from "@/lib/place-order";
// One-click reorder: same configuration and saved artwork, re-priced at TODAY's prices.
export async function POST(_: Request, { params }: { params: { id: string } }) {
  const sb = serverDb();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const { data: items } = await sb.from("order_items").select("design_id, products(*), configurations(*)").eq("order_id", params.id); // RLS: own orders only
  if (!items?.length) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  if (items.some((i: any) => !i.products)) return NextResponse.json({ error: "A product in this order is no longer available." }, { status: 409 });
  const lines = items.map((i: any) => ({ slug: i.products.slug, width_mm: i.configurations.width_mm, height_mm: i.configurations.height_mm, material: i.configurations.material, orientation: i.configurations.orientation, quantity: i.configurations.quantity }));
  const res = priceLines(lines, Object.fromEntries(items.map((i: any) => [i.products.slug, i.products])));
  if ("error" in res) return NextResponse.json({ error: res.error }, { status: 400 });
  const out = await placeOrder(sb, user.id, res, { designIds: items.map((i: any) => i.design_id), reorderOf: params.id });
  return "error" in out ? NextResponse.json(out, { status: 500 }) : NextResponse.json(out);
}
