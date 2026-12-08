import { redirect } from "next/navigation";
import { serverDb } from "./supabase-server";
// Every admin page and action calls this. Role is read from the database, never from the client.
export async function requireAdmin() {
  const sb = serverDb();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login?next=/admin");
  const { data: p } = await sb.from("profiles").select("role").eq("id", user.id).single();
  if (p?.role !== "admin") redirect("/");
  return { sb, user };
}
export const STAGES = ["quote", "order", "artwork", "proof", "production", "completed"] as const;
