import { NextResponse } from "next/server";
import { serverDb } from "@/lib/supabase-server";
import { clampElement, areaMm, El } from "@/lib/designer";
// Saves a design. Print-area limits are enforced HERE too: client geometry is re-clamped, never trusted.
export async function POST(req: Request) {
  const sb = serverDb(); const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const b = await req.json().catch(() => null); const els: El[] = b?.design?.elements;
  if (!Array.isArray(els) || els.length > 50) return NextResponse.json({ error: "Invalid design." }, { status: 400 });
  const { data: p } = await sb.from("products").select("id,print_area,min_w_mm,max_w_mm,min_h_mm,max_h_mm").eq("slug", b.product_slug).eq("active", true).maybeSingle();
  if (!p) return NextResponse.json({ error: "Unknown product." }, { status: 400 });
  const c = b.config ?? {}; if (!(c.width_mm >= p.min_w_mm && c.width_mm <= p.max_w_mm && c.height_mm >= p.min_h_mm && c.height_mm <= p.max_h_mm)) return NextResponse.json({ error: "Size is outside the allowed range." }, { status: 400 });
  const area = areaMm(p.print_area, c.width_mm, c.height_mm), clean: El[] = [];
  for (const e of els) {
    if (!["text", "image"].includes(e?.type) || ![e.x, e.y, e.w, e.h, e.rot].every(Number.isFinite)) return NextResponse.json({ error: "Invalid element." }, { status: 400 });
    if (e.type === "image" && !(typeof e.src === "string" && /^data:image\/(png|jpeg|svg\+xml);base64,/.test(e.src) && e.src.length < 2_500_000)) return NextResponse.json({ error: "Invalid or oversized image." }, { status: 400 });
    clean.push(clampElement({ ...e, text: String(e.text ?? "").slice(0, 200) }, area));
  }
  if (typeof b.artwork_path === "string" && !b.artwork_path.startsWith(user.id + "/")) return NextResponse.json({ error: "Invalid artwork file." }, { status: 400 });
  const { data, error } = await sb.from("saved_designs").insert({ customer_id: user.id, product_id: p.id, name: String(b.name ?? "").slice(0, 80), canvas_json: { elements: clean }, artwork_path: b.artwork_path ?? null, config: c, approved: false }).select("id").single();
  if (error || !data) return NextResponse.json({ error: "Could not save the design." }, { status: 500 });
  return NextResponse.json({ id: data.id });
}
