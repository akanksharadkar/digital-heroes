import { requireAdmin } from "@/lib/admin";
export const dynamic = "force-dynamic";
export default async function Customers({ searchParams }: { searchParams: { q?: string } }) {
  const { sb } = await requireAdmin();
  let q = sb.from("profiles").select("id,full_name,company,phone,role,created_at,orders(count)").order("created_at", { ascending: false }).limit(200);
  if (searchParams.q) q = q.or(`full_name.ilike.%${searchParams.q.replace(/[%,()]/g, "")}%,company.ilike.%${searchParams.q.replace(/[%,()]/g, "")}%`);
  const { data } = await q;
  return (<div><h1 className="font-display text-3xl font-bold">Customers</h1>
    <form className="my-5 flex gap-2"><input name="q" defaultValue={searchParams.q} placeholder="Name or company" className="rounded border border-line bg-paper px-2 py-1.5 text-sm" /><button className="rounded bg-accent px-4 py-1.5 text-sm font-medium text-white">Search</button></form>
    {!data?.length ? <p className="text-ink/70">No customers found.</p> : <table className="w-full rounded border border-line bg-paper text-sm"><thead><tr className="text-left"><th className="p-3">Name</th><th>Company</th><th>Phone</th><th>Role</th><th>Orders</th><th>Joined</th></tr></thead><tbody>
      {data.map((c: any) => <tr key={c.id} className="border-t border-line"><td className="p-3">{c.full_name ?? "—"}</td><td>{c.company ?? "—"}</td><td>{c.phone ?? "—"}</td><td className="capitalize">{c.role}</td><td>{c.orders?.[0]?.count ?? 0}</td><td>{new Date(c.created_at).toLocaleDateString("en-IN")}</td></tr>)}</tbody></table>}</div>);
}
