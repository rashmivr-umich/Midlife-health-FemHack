import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { authConfig, sessionCookieOptions } from "@/lib/session";

export async function proxy(request: NextRequest) {
  const { url, key } = authConfig();
  let response = NextResponse.next({ request });
  const auth = createServerClient(url, key, {
    cookieOptions: sessionCookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (values, headers) => {
        values.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        values.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });
  // Refresh the session here. FastAPI verifies the token and portal role independently.
  await auth.auth.getUser();
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = { matcher: ["/", "/patient", "/patient/check-in", "/patient/health/:path*", "/api/checkin/:path*", "/family", "/clinician", "/employer"] };
