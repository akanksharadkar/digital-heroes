// Email via Resend's REST API. Without RESEND_API_KEY this is a no-op (in-app notifications still work).
export async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY; if (!key) return false;
  try {
    const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM ?? "Digital Heroes <onboarding@resend.dev>", to, subject, html }) });
    return r.ok;
  } catch { return false; }
}
