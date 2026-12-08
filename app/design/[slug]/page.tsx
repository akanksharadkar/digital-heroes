import { notFound } from "next/navigation";
import { serverDb } from "@/lib/supabase-server";
import Designer from "@/components/Designer";
export const dynamic = "force-dynamic";
export default async function DesignPage({ params, searchParams: sp }: { params: { slug: string }; searchParams: Record<string, string> }) {
  const sb = serverDb(); const { data: { user } } = await sb.auth.getUser();
  const { data: p } = await sb.from("products").select("slug,name,bleed_mm,print_area,min_w_mm,max_w_mm,min_h_mm,max_h_mm,materials").eq("slug", params.slug).eq("active", true).maybeSingle();
  if (!p || !user) notFound();
  const clamp = (v: number, lo: number, hi: number, d: number) => (Number.isFinite(v) && v >= lo && v <= hi ? v : d);
  const cfg = { width_mm: clamp(Number(sp.w), p.min_w_mm, p.max_w_mm, Math.min(p.max_w_mm, p.min_w_mm * 2)), height_mm: clamp(Number(sp.h), p.min_h_mm, p.max_h_mm, Math.min(p.max_h_mm, p.min_h_mm * 2)),
    material: p.materials.some((m: any) => m.key === sp.material) ? sp.material : p.materials[0].key, orientation: sp.orientation === "portrait" ? "portrait" : "landscape", quantity: clamp(Number(sp.qty), 1, 1000000, 100) };
  let initial = null, name = "";
  if (sp.design) { const { data: d } = await sb.from("saved_designs").select("name,canvas_json").eq("id", sp.design).maybeSingle(); if (d) { initial = d.canvas_json; name = d.name ?? ""; } } // RLS: own designs only
  return (<div className="mx-auto max-w-6xl px-5 py-10"><h1 className="mb-1 font-display text-3xl font-bold">Design: {p.name}</h1><p className="mb-6 text-sm text-ink/70">Build your artwork inside the print area, then save it and add it to your cart.</p>
    <Designer product={p} cfg={cfg} userId={user.id} initial={initial} initialName={name} /></div>);
}
