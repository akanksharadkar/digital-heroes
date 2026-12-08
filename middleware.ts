import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
// Refreshes the auth session and keeps signed-out visitors away from private pages.
export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list: { name: string; value: string; options?: any }[]) => { list.forEach(({ name, value }) => req.cookies.set(name, value)); res = NextResponse.next({ request: req }); list.forEach(({ name, value, options }) => res.cookies.set(name, value, options)); },
    },
  });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) { const u = req.nextUrl.clone(); u.pathname = "/login"; u.searchParams.set("next", req.nextUrl.pathname); return NextResponse.redirect(u); }
  return res;
}
export const config = { matcher: ["/account/:path*", "/checkout/:path*", "/admin/:path*", "/design/:path*"] };
