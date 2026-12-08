import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (<div className="mx-auto max-w-6xl px-5 py-10">
    <div className="mb-8 flex gap-5 border-b border-line pb-3 text-sm font-medium"><span className="rounded bg-ink px-2 py-0.5 text-xs text-paper">ADMIN</span>
      {[["/admin", "Dashboard"], ["/admin/orders", "Orders"], ["/admin/customers", "Customers"], ["/admin/products", "Products"]].map(([h, l]) => <Link key={h} href={h} className="hover:text-accent">{l}</Link>)}</div>{children}</div>);
}
