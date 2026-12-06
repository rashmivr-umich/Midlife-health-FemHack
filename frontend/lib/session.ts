import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export function authConfig() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error("Supabase frontend server configuration is missing.");
  return { url, key };
}

export const sessionCookieOptions = { httpOnly: true, sameSite: "lax" as const };

export async function sessionClient(writeCookies = false) {
  const jar = await cookies();
  const { url, key } = authConfig();
  return createServerClient(url, key, {
    cookieOptions: sessionCookieOptions,
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (values) => {
        if (writeCookies) {
          values.forEach(({ name, value, options }) => jar.set(name, value, options));
        }
      },
    },
  });
}
