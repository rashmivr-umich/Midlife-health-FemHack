import { z } from "zod";
import { sessionClient } from "@/lib/session";
import { roleSchema } from "@/lib/portals";

const viewerSchema = z.object({
  roles: z.array(roleSchema),
  consents: z.array(z.object({ purpose: z.string(), granted: z.boolean() })).default([]),
  profile: z.object({ preferred_name: z.string() }).nullable(),
});

export async function viewer() {
  const auth = await sessionClient();
  const { data: { session } } = await auth.auth.getSession();
  if (!session) return { state: "signed-out" } as const;
  try {
    // The API verifies the session from Supabase before it returns any user data.
    const response = await fetch(new URL("/api/v1/me", process.env.HERCIRCLE_API_URL ?? "http://127.0.0.1:8000"), {
      headers: { Authorization: `Bearer ${session.access_token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    if (response.status === 401) return { state: "signed-out" } as const;
    if (response.ok) {
      const data = viewerSchema.parse(await response.json());
      return { state: "ready", ...data } as const;
    }
  } catch {
    return { state: "unavailable" } as const;
  }
  return { state: "unavailable" } as const;
}
