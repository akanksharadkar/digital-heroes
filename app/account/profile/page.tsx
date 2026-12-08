import { serverDb } from "@/lib/supabase-server";
import ProfileForm from "@/components/ProfileForm";
export const dynamic = "force-dynamic";
export default async function Profile() {
  const sb = serverDb(); const { data: { user } } = await sb.auth.getUser();
  const { data: p } = await sb.from("profiles").select("*").eq("id", user!.id).single();
  return (<div><h1 className="font-display text-3xl font-bold">Profile</h1><p className="mb-6 mt-1 text-sm text-ink/70">{user!.email} · {p?.role} account</p>
    <ProfileForm id={user!.id} full_name={p?.full_name ?? ""} phone={p?.phone ?? ""} company={p?.company ?? ""} /></div>);
}
