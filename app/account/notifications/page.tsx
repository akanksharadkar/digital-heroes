import Link from "next/link";
import { serverDb } from "@/lib/supabase-server";
export const dynamic = "force-dynamic";
export default async function Notifications() {
  const sb = serverDb(); const { data } = await sb.from("notifications").select("id,message,order_id,read,created_at").order("created_at", { ascending: false }).limit(50);
  await sb.from("notifications").update({ read: true }).eq("read", false);
  return (<div><h1 className="font-display text-3xl font-bold">Notifications</h1>
    {!data?.length ? <p className="mt-4 text-ink/70">Nothing yet. Order, proof and payment updates appear here.</p> :
      <ul className="mt-6 divide-y divide-line rounded border border-line bg-paper">{data.map((n) => <li key={n.id} className="p-4 text-sm">{!n.read && <span className="mr-2 rounded bg-accent px-1.5 text-xs text-white">new</span>}{n.order_id ? <Link className="underline" href={`/account/orders/${n.order_id}`}>{n.message}</Link> : n.message}<span className="ml-2 text-ink/50">{new Date(n.created_at).toLocaleString("en-IN")}</span></li>)}</ul>}</div>);
}
