import Link from "next/link";
export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (<div className="mx-auto max-w-6xl px-5 py-10">
    <div className="mb-8 flex gap-5 border-b border-line pb-3 text-sm font-medium">
      {[["/account", "Orders"], ["/account/proofs", "Active proofs"], ["/account/designs", "Saved designs"], ["/account/notifications", "Notifications"], ["/account/profile", "Profile"]].map(([h, l]) => <Link key={h} href={h} className="hover:text-accent">{l}</Link>)}
    </div>{children}</div>);
}
