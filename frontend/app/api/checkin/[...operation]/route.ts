import { sessionClient } from "@/lib/session";

const uuid = "[a-fA-F0-9-]{36}";
const routes = {
  GET: [/^dashboard$/, /^dashboard\/modules\/[a-z-]+$/, new RegExp(`^conversations/${uuid}$`), new RegExp(`^drafts/${uuid}$`)],
  POST: [
    /^dashboard\/(entries|import|explain)$/,
    /^voice\/transcriptions$/, /^conversations$/,
    new RegExp(`^conversations/${uuid}/(turns|finish)$`),
    new RegExp(`^conversations/${uuid}/turns/${uuid}/speech$`),
    new RegExp(`^drafts/${uuid}/(confirm|discard)$`),
  ],
  DELETE: [new RegExp(`^dashboard/entries/${uuid}$`)],
  PUT: [new RegExp(`^dashboard/entries/${uuid}$`), /^me\/consents\/(voice_processing|conversational_ai|confirmed_history_context)$/],
};

async function forward(request: Request, { params }: { params: Promise<{ operation: string[] }> }) {
  const operation = (await params).operation.join("/");
  const method = request.method as keyof typeof routes;
  if (!routes[method]?.some((pattern) => pattern.test(operation))) return new Response(null, { status: 404 });
  if (method !== "GET" && request.headers.get("origin") !== new URL(request.url).origin) {
    return new Response(null, { status: 403 });
  }
  const auth = await sessionClient(true);
  const { data: { session } } = await auth.auth.getSession();
  if (!session) return Response.json({ error: { message: "Sign in to continue." } }, { status: 401 });
  try {
    const headers: Record<string, string> = { Authorization: `Bearer ${session.access_token}` };
    let body: Uint8Array<ArrayBuffer> | undefined;
    const contentType = request.headers.get("content-type");
    if (method !== "GET" && contentType) {
      const max = operation === "voice/transcriptions" ? 5 * 1024 * 1024 + 16384 : 128 * 1024;
      const reader = request.body?.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      if (reader) {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > max) {
            await reader.cancel();
            return Response.json({ error: { message: "The upload is too large." } }, { status: 413 });
          }
          chunks.push(value);
        }
      }
      body = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) {
        body.set(chunk, offset);
        offset += chunk.byteLength;
      }
      headers["Content-Type"] = contentType;
    }
    const target = new URL(`/api/v1/${operation}`, process.env.HERCIRCLE_API_URL ?? "http://127.0.0.1:8000");
    if (operation.startsWith("dashboard/")) {
      const query = new URL(request.url).searchParams;
      for (const name of ["days", "version"]) {
        const value = query.get(name);
        if (value && /^\d{1,9}$/.test(value)) target.searchParams.set(name, value);
      }
    }
    const upstream = await fetch(target, {
      method, headers, body, cache: "no-store", signal: AbortSignal.timeout(90_000),
      redirect: "error",
    });
    return new Response(upstream.body, { status: upstream.status, headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "application/json",
      "Cache-Control": "no-store",
    } });
  } catch {
    return Response.json({ error: { message: "The check-in service could not be reached. Try again." } }, { status: 503 });
  }
}

export { forward as GET, forward as POST, forward as PUT, forward as DELETE };
