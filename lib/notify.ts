import type { SupabaseClient } from "@supabase/supabase-js";
import { adminDb } from "./supabase-server";
import { sendEmail } from "./email";
// In-app notification (always, when permitted) + email (when a service key and RESEND_API_KEY exist). Never throws.
export async function notify(sb: SupabaseClient, userId: string, orderId: string | null, kind: string, message: string) {
  try {
    const admin = adminDb();
    const { data: row } = await (admin ?? sb).from("notifications").insert({ user_id: userId, order_id: orderId, kind, message }).select("id").single();
    if (!admin) return;
    const to = (await admin.auth.admin.getUserById(userId)).data.user?.email;
    const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
    if (to && (await sendEmail(to, `Digital Heroes: ${message}`, `<p>${message}</p><p><a href="${site}/account">Open your account</a></p>`)) && row) await admin.from("notifications").update({ emailed: true }).eq("id", row.id);
  } catch { /* notifications must never break the main flow */ }
}
