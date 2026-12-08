"use client";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Area, Design, El, FONTS, areaMm, clampElement, hitTest, renderSvg } from "@/lib/designer";
import { browserDb } from "@/lib/supabase-browser";
import { addToCart } from "@/lib/cart";

type Cfg = { width_mm: number; height_mm: number; material: string; orientation: string; quantity: number };
const uid = () => crypto.randomUUID();
export default function Designer({ product, cfg, userId, initial, initialName }: { product: { slug: string; name: string; bleed_mm: number; print_area: Area }; cfg: Cfg; userId: string; initial: Design | null; initialName: string }) {
  const router = useRouter(), box = useRef<HTMLDivElement>(null), drag = useRef<{ dx: number; dy: number } | null>(null);
  const { width_mm: W, height_mm: H } = cfg, b = Number(product.bleed_mm), area = useMemo(() => areaMm(product.print_area, W, H), [product, W, H]);
  const [els, setEls] = useState<El[]>(initial?.elements ?? []), [sel, setSel] = useState<string | null>(null);
  const [name, setName] = useState(initialName), [msg, setMsg] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const [designId, setDesignId] = useState<string | null>(null), [artPath, setArtPath] = useState<string | null>(null);
  const cur = els.find((e) => e.id === sel) ?? null;
  const svg = useMemo(() => renderSvg({ elements: els }, { W, H, bleed: b, area: product.print_area, guides: true }), [els, W, H, b, product.print_area]);
  const patch = (id: string, p: Partial<El>) => setEls((l) => l.map((e) => (e.id === id ? clampElement({ ...e, ...p }, area) : e)));
  const toMm = (ev: React.PointerEvent) => { const r = box.current!.getBoundingClientRect(); return { x: ((ev.clientX - r.left) / r.width) * (W + 2 * b) - b, y: ((ev.clientY - r.top) / r.height) * (H + 2 * b) - b }; };
  const down = (ev: React.PointerEvent) => { const p = toMm(ev), hit = hitTest(els, p.x, p.y); setSel(hit?.id ?? null); if (hit) { drag.current = { dx: hit.x - p.x, dy: hit.y - p.y }; box.current!.setPointerCapture(ev.pointerId); } };
  const move = (ev: React.PointerEvent) => { if (!drag.current || !sel) return; const p = toMm(ev); patch(sel, { x: p.x + drag.current.dx, y: p.y + drag.current.dy }); };
  const addText = () => { const e = clampElement({ id: uid(), type: "text", x: area.x + area.w / 2, y: area.y + area.h / 2, w: 10, h: 10, rot: 0, text: "Your text", font: "Sans", size: Math.max(4, area.h / 6), color: "#111111", tracking: 0 }, area); setEls((l) => [...l, e]); setSel(e.id); };
  function addLogo(f: File | undefined) {
    setErr(""); if (!f) return;
    if (!/^image\/(png|jpeg|svg\+xml)$/.test(f.type)) return setErr("Logos must be PNG, JPG or SVG.");
    if (f.size > 1.5 * 1024 * 1024) return setErr("Logo is larger than 1.5 MB.");
    const rd = new FileReader(); rd.onload = () => { const im = new Image(); im.onload = () => { const k = im.width / im.height || 1, w = Math.min(area.w / 2, (area.h / 2) * k), e = clampElement({ id: uid(), type: "image", x: area.x + area.w / 2, y: area.y + area.h / 2, w, h: w / k, rot: 0, src: String(rd.result) }, area); setEls((l) => [...l, e]); setSel(e.id); }; im.src = String(rd.result); }; rd.readAsDataURL(f);
  }
  async function uploadArtwork(f: File | undefined) {
    setErr(""); setMsg(""); if (!f) return;
    const ext = f.name.split(".").pop()?.toLowerCase() ?? ""; if (!["pdf", "svg", "ai", "png"].includes(ext)) return setErr("Artwork must be PDF, SVG, AI or PNG.");
    if (f.size > 25 * 1024 * 1024) return setErr("Artwork is larger than 25 MB.");
    const path = `${userId}/${uid()}.${ext}`, { error } = await browserDb().storage.from("artwork").upload(path, f);
    if (error) return setErr("Upload failed: " + error.message); setArtPath(path); setMsg(`Artwork “${f.name}” uploaded. Save the design to attach it.`);
  }
  async function save() {
    setErr(""); setMsg(""); if (!els.length && !artPath) return setErr("Add some text, a logo, or upload artwork first.");
    setBusy(true); const res = await fetch("/api/designs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ product_slug: product.slug, name: name.trim() || "Untitled design", design: { elements: els }, config: cfg, artwork_path: artPath }) });
    const j = await res.json(); setBusy(false); if (!res.ok) return setErr(j.error); setDesignId(j.id); setMsg("Design saved to your account.");
  }
  const c = "mt-1 w-full rounded border border-line bg-paper px-2 py-1 text-sm", btn = "rounded border border-ink px-3 py-1.5 text-sm font-medium";
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div>
        <div ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)} className="relative w-full touch-none select-none rounded border border-line bg-paper shadow-sm" style={{ aspectRatio: `${W + 2 * b} / ${H + 2 * b}` }} aria-label="Design canvas">
          <div className="absolute inset-0" dangerouslySetInnerHTML={{ __html: svg.replace("<svg ", '<svg style="width:100%;height:100%" ') }} />
          {cur && <div className="pointer-events-none absolute border border-accent" style={{ left: `${((cur.x - cur.w / 2 + b) / (W + 2 * b)) * 100}%`, top: `${((cur.y - cur.h / 2 + b) / (H + 2 * b)) * 100}%`, width: `${(cur.w / (W + 2 * b)) * 100}%`, height: `${(cur.h / (H + 2 * b)) * 100}%`, transform: `rotate(${cur.rot}deg)` }} />}
        </div>
        <p className="mt-2 text-xs text-ink/60">{W}×{H} mm · <span className="text-red-700">red dashed = trim</span> · <span className="text-accent">green dashed = print area</span>. Anything outside the print area is blocked and will not print. Bleed {b} mm is added in the print file.</p>
      </div>
      <aside className="space-y-4">
        <div className="flex flex-wrap gap-2"><button onClick={addText} className={btn}>+ Text</button><label className={btn + " cursor-pointer"}>+ Logo<input type="file" accept="image/png,image/jpeg,image/svg+xml" className="hidden" onChange={(e) => { addLogo(e.target.files?.[0]); e.target.value = ""; }} /></label>
          {cur && <button onClick={() => { setEls((l) => l.filter((e) => e.id !== cur.id)); setSel(null); }} className={btn + " text-red-700"}>Delete</button>}</div>
        {cur ? <div className="space-y-2 rounded border border-line bg-paper p-3">
          {cur.type === "text" && <>
            <label className="block text-sm">Text<input className={c} value={cur.text} onChange={(e) => patch(cur.id, { text: e.target.value })} /></label>
            <div className="grid grid-cols-2 gap-2"><label className="text-sm">Font<select className={c} value={cur.font} onChange={(e) => patch(cur.id, { font: e.target.value })}>{Object.keys(FONTS).map((f) => <option key={f}>{f}</option>)}</select></label>
              <label className="text-sm">Colour<input type="color" className={c + " h-8 p-0"} value={cur.color} onChange={(e) => patch(cur.id, { color: e.target.value })} /></label>
              <label className="text-sm">Size (mm)<input type="number" min={1} step={0.5} className={c} value={Math.round((cur.size ?? 8) * 10) / 10} onChange={(e) => patch(cur.id, { size: Number(e.target.value) || 1 })} /></label>
              <label className="text-sm">Tracking<input type="number" step={0.1} className={c} value={cur.tracking ?? 0} onChange={(e) => patch(cur.id, { tracking: Number(e.target.value) || 0 })} /></label></div>
            <label className="block text-sm"><input type="checkbox" checked={!!cur.fit} onChange={(e) => patch(cur.id, { fit: e.target.checked, w: e.target.checked ? area.w * 0.6 : cur.w })} /> Shrink to fit box (use {"{{column}}"} for CSV merge)</label></>}
          <label className="block text-sm">Scale<input type="range" min={20} max={300} defaultValue={100} onChange={(e) => { const k = Number(e.target.value) / 100; patch(cur.id, { w: cur.w * k, h: cur.h * k, size: cur.size ? cur.size * k : undefined }); e.target.value = "100"; }} className="w-full" /></label>
          <label className="block text-sm">Rotate: {Math.round(cur.rot)}°<input type="range" min={-180} max={180} value={cur.rot} onChange={(e) => patch(cur.id, { rot: Number(e.target.value) })} className="w-full" /></label></div>
          : <p className="text-sm text-ink/60">Click an element on the canvas to edit it, or drag it to move.</p>}
        <label className="block text-sm font-medium">Design name<input className={c} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></label>
        <label className="block rounded border border-dashed border-line p-3 text-sm">Or upload finished artwork (PDF, SVG, AI, PNG)<input type="file" accept=".pdf,.svg,.ai,.png" className="mt-1 block text-xs" onChange={(e) => uploadArtwork(e.target.files?.[0])} /></label>
        {err && <p role="alert" className="text-sm text-red-700">{err}</p>}{msg && <p role="status" className="text-sm text-accent-dark">{msg}</p>}
        <button disabled={busy} onClick={save} className="w-full rounded bg-accent px-4 py-2 font-medium text-white hover:bg-accent-dark disabled:opacity-50">{busy ? "Saving…" : "Save design"}</button>
        {designId && <button onClick={() => { addToCart({ slug: product.slug, name: product.name, width_mm: cfg.width_mm, height_mm: cfg.height_mm, material: cfg.material, orientation: cfg.orientation, quantity: cfg.quantity, design_id: designId }); router.push("/cart"); }} className="w-full rounded border border-ink px-4 py-2 font-medium">Add to cart with this design</button>}
      </aside>
    </div>);
}
