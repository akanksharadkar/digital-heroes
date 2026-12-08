"use client";
import { useMemo, useState } from "react";
import { quote, PricedProduct } from "@/lib/pricing";
import { inr } from "@/lib/supabase";
import { addToCart } from "@/lib/cart";
import { useRouter } from "next/navigation";

// Live price calculator: recomputes on every change using the same engine the server uses at checkout.
export default function Calculator({ product }: { product: PricedProduct & { name: string; slug: string } }) {
  const router = useRouter();
  const [w, setW] = useState(product.min_w_mm * 2 > product.max_w_mm ? product.min_w_mm : product.min_w_mm * 2);
  const [h, setH] = useState(product.min_h_mm * 2 > product.max_h_mm ? product.min_h_mm : product.min_h_mm * 2);
  const [material, setMaterial] = useState(product.materials[0].key);
  const [orientation, setOrientation] = useState<"landscape" | "portrait">("landscape");
  const [qty, setQty] = useState(100);
  const q = useMemo(() => quote(product, { width_mm: w, height_mm: h, material, quantity: qty }), [product, w, h, material, qty]);
  const num = (v: string) => (v === "" ? 0 : Number(v));
  const field = "mt-1 w-full rounded border border-line bg-paper px-3 py-2";
  const flip = (o: "landscape" | "portrait") => { if (o !== orientation) { setW(h); setH(w); setOrientation(o); } };
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="text-sm font-medium">Width (mm)<input className={field} type="number" inputMode="numeric" value={w || ""} onChange={(e) => setW(num(e.target.value))} /></label>
        <label className="text-sm font-medium">Height (mm)<input className={field} type="number" inputMode="numeric" value={h || ""} onChange={(e) => setH(num(e.target.value))} /></label>
        <label className="text-sm font-medium">Material
          <select className={field} value={material} onChange={(e) => setMaterial(e.target.value)}>
            {product.materials.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
          </select></label>
        <label className="text-sm font-medium">Quantity<input className={field} type="number" inputMode="numeric" min={1} value={qty || ""} onChange={(e) => setQty(num(e.target.value))} /></label>
        <div className="sm:col-span-2" role="group" aria-label="Orientation">
          <span className="text-sm font-medium">Orientation</span>
          <div className="mt-1 flex gap-2">
            {(["landscape", "portrait"] as const).map((o) => (
              <button key={o} type="button" onClick={() => flip(o)} aria-pressed={orientation === o}
                className={`rounded border px-4 py-2 text-sm capitalize ${orientation === o ? "border-accent bg-accent text-white" : "border-line bg-paper"}`}>{o}</button>
            ))}
          </div>
        </div>
      </div>
      <aside className="rounded border border-ink bg-ink p-6 text-paper" aria-live="polite">
        {q.ok ? (
          <>
            <p className="text-sm text-paper/70">Per unit</p>
            <p className="font-display text-4xl font-bold">{inr(q.unitPrice)}</p>
            {q.discountPct > 0 && <p className="mt-1 text-sm text-brass">{q.discountPct}% volume discount applied (was {inr(q.unitBase)})</p>}
            <dl className="mt-5 space-y-2 border-t border-paper/20 pt-4 text-sm">
              {q.setupFee > 0 && <div className="flex justify-between"><dt>Setup</dt><dd>{inr(q.setupFee)}</dd></div>}
              <div className="flex justify-between text-base font-semibold"><dt>Total incl. GST</dt><dd>{inr(q.total)}</dd></div>
              <div className="flex justify-between text-paper/60"><dt>GST included</dt><dd>{inr(q.taxIncluded)}</dd></div>
            </dl>
            <a href={`/design/${product.slug}?w=${w}&h=${h}&material=${material}&orientation=${orientation}&qty=${qty}`} className="mt-3 block w-full rounded border border-paper/40 px-4 py-2 text-center font-medium">Design online</a>
            <button type="button" onClick={() => { addToCart({ slug: product.slug, name: product.name, width_mm: w, height_mm: h, material, orientation, quantity: qty }); router.push("/cart"); }} className="mt-5 w-full rounded bg-accent px-4 py-2 font-medium text-white hover:bg-accent-dark">Add to cart</button>
            {q.nextTier && <p className="mt-4 text-sm text-paper/80">Order {q.nextTier.min_qty} or more to save {q.nextTier.pct}% per unit.</p>}
          </>
        ) : <p className="text-sm text-brass">{q.error}</p>}
      </aside>
    </div>
  );
}
