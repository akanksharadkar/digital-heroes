import Link from "next/link";
import { db, inr } from "@/lib/supabase";
import { quote, PricedProduct } from "@/lib/pricing";
export const revalidate = 60;

export default async function Home() {
  const sb = db();
  const { data: cats, error } = sb
    ? await sb.from("categories").select("slug,name,blurb,products(slug,name,min_w_mm,min_h_mm,materials,base_rate_per_sqcm,min_unit_price,setup_fee,discount_tiers,tax_rate,max_w_mm,max_h_mm)").eq("active", true).order("sort_order")
    : { data: null, error: null };
  return (
    <>
      <section className="mx-auto max-w-6xl px-5 pb-10 pt-16">
        <h1 className="max-w-3xl font-display text-5xl font-bold leading-[1.05] sm:text-6xl">
          Print that ships the day your proof is approved.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-ink/75">Pick a size, see the price move as you type, then design in the browser or upload your own artwork.</p>
      </section>
      <section id="divisions" className="mx-auto max-w-6xl px-5">
        {!cats || error ? (
          <div className="rounded border border-line bg-paper p-8">
            <p className="font-display text-xl font-semibold">The catalogue isn’t connected yet.</p>
            <p className="mt-2 text-ink/70">{error ? error.message : "Add your Supabase keys to .env.local, then run schema.sql and seed.sql."}</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cats.map((c: any) => {
              const p = c.products?.[0];
              const from = p ? (() => { const q = quote(p as PricedProduct, { width_mm: p.min_w_mm, height_mm: p.min_h_mm, material: p.materials[0].key, quantity: 1 }); return q.ok ? q.unitPrice : null; })() : null;
              return (
                <Link key={c.slug} href={p ? `/products/${p.slug}` : "#"} className="tile flex min-h-[200px] flex-col justify-between rounded border border-line bg-paper p-6">
                  <div>
                    <h2 className="font-display text-2xl font-semibold">{c.name}</h2>
                    <p className="mt-2 text-ink/70">{c.blurb}</p>
                  </div>
                  <p className="text-sm font-medium text-accent">{from ? `From ${inr(from)} each` : "Coming soon"}</p>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
