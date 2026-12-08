"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CartItem, getCart, setCart } from "@/lib/cart";
import { browserDb } from "@/lib/supabase-browser";
import { quote, PricedProduct } from "@/lib/pricing";
import { inr } from "@/lib/supabase";
import { priceLines } from "@/lib/order";
export default function CartView() {
  const r = useRouter();
  const [items, setItems] = useState<CartItem[] | null>(null), [prods, setProds] = useState<Record<string, any>>({});
  const [err, setErr] = useState(""), [busy, setBusy] = useState(false), [done, setDone] = useState<{ order_no: number; total: number } | null>(null);
  useEffect(() => { const c = getCart(); setItems(c); if (!c.length) return;
    browserDb().from("products").select("*").in("slug", [...new Set(c.map((i) => i.slug))]).then(({ data }) => setProds(Object.fromEntries((data ?? []).map((p: any) => [p.slug, p])))); }, []);
  if (done) return <div className="rounded border border-line bg-paper p-6"><h1 className="font-display text-2xl font-bold">Order #{done.order_no} placed</h1>
    <p className="mt-2">No payment was taken yet. The order is marked <strong>payment pending</strong>; open it under My orders to pay if online payment is enabled. Total due: {inr(done.total)}.</p>
    <Link className="mt-4 inline-block text-accent underline" href="/account">View my orders</Link></div>;
  if (items === null) return <p>Loading your cart…</p>;
  if (!items.length) return <div><h1 className="font-display text-2xl font-bold">Your cart is empty</h1><Link href="/#divisions" className="mt-3 inline-block text-accent underline">Browse products</Link></div>;
  const remove = (id: string) => { const n = items.filter((i) => i.id !== id); setCart(n); setItems(n); };
  const raw = Object.keys(prods).length ? priceLines(items, prods as Record<string, PricedProduct & { id: string }>) : null;
  const priced = raw && !("error" in raw) ? raw : null, pricedErr = raw && "error" in raw ? raw.error : "";
  async function checkout() {
    setBusy(true); setErr("");
    const res = await fetch("/api/checkout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items }) });
    const j = await res.json(); setBusy(false);
    if (res.status === 401) return r.push("/login?next=/cart");
    if (!res.ok) return setErr(j.error); setCart([]); setItems([]); if (j.url) { window.location.href = j.url; return; } setDone(j);
  }
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <div className="space-y-3">{items.map((i) => { const q = prods[i.slug] ? quote(prods[i.slug], i) : null;
        return <div key={i.id} className="flex justify-between gap-4 rounded border border-line bg-paper p-4">
          <div><p className="font-display font-semibold">{i.name}</p><p className="text-sm text-ink/70">{i.width_mm}×{i.height_mm} mm · {i.material} · {i.orientation} · qty {i.quantity}{i.design_id ? " · with saved design" : ""}</p>
            {q && !q.ok && <p className="text-sm text-red-700">{q.error}</p>}</div>
          <div className="text-right"><p className="font-semibold">{q?.ok ? inr(q.total) : "—"}</p><button onClick={() => remove(i.id)} className="text-sm text-accent underline">Remove</button></div></div>; })}</div>
      <aside className="h-fit rounded border border-ink bg-ink p-6 text-paper">
        {priced ? <dl className="space-y-2 text-sm"><div className="flex justify-between"><dt>Subtotal</dt><dd>{inr(priced.subtotal)}</dd></div>
          <div className="flex justify-between"><dt>GST included</dt><dd>{inr(priced.tax)}</dd></div>
          <div className="flex justify-between border-t border-paper/20 pt-2 text-base font-semibold"><dt>Total</dt><dd>{inr(priced.total)}</dd></div></dl>
          : <p className="text-sm text-brass">{pricedErr || "Calculating…"}</p>}
        {err && <p role="alert" className="mt-3 text-sm text-brass">{err}</p>}
        <button disabled={busy || !priced} onClick={checkout} className="mt-4 w-full rounded bg-accent px-4 py-2 font-medium text-white hover:bg-accent-dark disabled:opacity-50">{busy ? "Placing order…" : "Place order"}</button>
        <p className="mt-3 text-xs text-paper/60">If online payment is enabled you are sent to Stripe; otherwise the order is saved as payment pending and no card is charged.</p>
      </aside>
    </div>);
}
