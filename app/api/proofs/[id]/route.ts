import { NextResponse } from "next/server";
import { serverDb } from "@/lib/supabase-server";
// Customer answers a proof. RLS + DB trigger enforce: own order, pending, latest version only.
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const sb = serverDb();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  const { decision, comment } = await req.json().catch(() => ({}));
  if (!["approved", "changes_requested"].includes(decision)) return NextResponse.json({ error: "Invalid decision." }, { status: 400 });
  const note = typeof comment === "string" ? comment.trim().slice(0, 1000) : "";
  if (decision === "changes_requested" && note.length < 5) return NextResponse.json({ error: "Tell us what to change (at least a few words)." }, { status: 400 });
  const { error } = await sb.from("approvals").insert({ proof_id: params.id, user_id: user.id, decision, comment: note || null });
  if (error) return NextResponse.json({ error: "This proof can no longer be answered (already answered, or a newer version exists)." }, { status: 409 });
  return NextResponse.json({ ok: true });
}
