import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED = [
  "/dashboard",
  "/hari-ini",
  "/rencana",
  "/dompet",
  "/cetak",
  "/pengaturan",
  "/skor",
  "/partner",
  "/profil",
  "/mulai",
  "/admin",
  "/paket",
  "/tiket",
  "/notifikasi",
  "/siklus",
  "/kalender",
  "/impor",
];
const AUTH_PAGES = ["/login", "/register"];

function matches(pathname: string, prefixes: string[]) {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  // getClaims memverifikasi JWT dan menyegarkan sesi bila perlu.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const { pathname } = request.nextUrl;

  const redirectTo = (path: string) => {
    const target = request.nextUrl.clone();
    target.pathname = path;
    target.search = "";
    const res = NextResponse.redirect(target);
    for (const cookie of response.cookies.getAll()) res.cookies.set(cookie);
    return res;
  };

  if (!claims && matches(pathname, PROTECTED)) {
    const target = request.nextUrl.clone();
    target.pathname = "/login";
    target.search = `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(target);
  }

  if (claims && matches(pathname, AUTH_PAGES)) return redirectTo("/dashboard");

  if (matches(pathname, ["/admin"])) {
    const role = (claims?.app_metadata as { role?: string } | undefined)?.role;
    if (role !== "admin") return redirectTo("/dashboard");
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots\\.txt|sitemap\\.xml|llms(?:-full)?\\.txt|\\.well-known/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
