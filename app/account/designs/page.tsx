import { serverDb } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";
export default async function Designs() {
  const { data } = await serverDb().from("saved_designs").select("id,name,approved,config,created_at,products(name,slug)").order("created_at", { ascending: false });
  return (<div><h1 className="font-display text-3xl font-bold">Saved designs</h1>
    {!data?.length ? <p className="mt-4 text-ink/70">No saved designs yet. Designs you create in the editor will appear here.</p> :
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">{data.map((d: any) => <li key={d.id} className="rounded border border-line bg-paper p-4"><p className="font-display font-semibold">{d.name || "Untitled design"}</p><p className="text-sm text-ink/70">{d.products?.name} · {d.approved ? "Approved" : "Draft"}</p>
        <a className="mt-2 inline-block text-sm text-accent underline" href={`/design/${d.products?.slug}?design=${d.id}`}>Open in editor</a>
        {d.config && <p className="mt-1 text-xs text-ink/60">{d.config.width_mm}×{d.config.height_mm} mm · {d.config.material}</p>}</li>)}</ul>}</div>);
}
