import { notFound } from "next/navigation";
import { db } from "@/lib/supabase";
import Calculator from "@/components/Calculator";
export const revalidate = 60;

export default async function ProductPage({ params }: { params: { slug: string } }) {
  const sb = db();
  if (!sb) return <p className="mx-auto max-w-6xl p-10">Catalogue not connected.</p>;
  const { data: p } = await sb.from("products").select("*, categories(name)").eq("slug", params.slug).eq("active", true).maybeSingle();
  if (!p) notFound();
  return (
    <div className="mx-auto max-w-6xl px-5 py-12">
      <p className="text-sm text-accent">{(p as any).categories?.name}</p>
      <h1 className="font-display text-4xl font-bold">{p.name}</h1>
      <p className="mt-2 mb-8 max-w-xl text-ink/70">{p.description}</p>
      <Calculator product={p} />
    </div>
  );
}
