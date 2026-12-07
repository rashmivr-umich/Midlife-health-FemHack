import { sessionClient } from "@/lib/session";

const uuid = "[a-fA-F0-9-]{36}";
const routes = {
  GET: [/^employer$/, new RegExp(`^employer/${uuid}(?:/report)?$`), /^clinical\/(patient|practice)$/, new RegExp(`^clinical/patients/${uuid}(?:/report)?$`), /^journey(?:\/chat)?$/, new RegExp(`^journey/${uuid}/(preview|summary)$`), /^support$/, /^dashboard$/, /^dashboard\/modules\/[a-z-]+$/, new RegExp(`^conversations/${uuid}$`), new RegExp(`^drafts/${uuid}$`)],
  POST: [
    /^clinical\/(invite|practices)$/, new RegExp(`^clinical/connections/${uuid}/(accept|decline|revoke|preview)$`),
    new RegExp(`^clinical/patients/${uuid}/brief$`),
    /^dashboard\/(entries|import|explain)$/,
    /^support\/(invite|share|suggest|ask)$/,
    /^journey\/(chat(?:\/(speech|greeting))?|transcription)$/, new RegExp(`^journey/${uuid}/(preview|suggestions)$`),
    new RegExp(`^support/invitations/${uuid}/(accept_invite|decline_invite|revoke)$`),
    new RegExp(`^support/actions/${uuid}/(cancel|accept_action|complete|decline_action)$`),
    /^voice\/transcriptions$/, /^conversations$/,
    new RegExp(`^conversations/${uuid}/(turns|finish)$`),
    new RegExp(`^conversations/${uuid}/turns/${uuid}/speech$`),
    new RegExp(`^drafts/${uuid}/(confirm|discard)$`),
  ],
  DELETE: [/^journey\/chat$/, new RegExp(`^dashboard/entries/${uuid}$`)],
  PUT: [new RegExp(`^clinical/connections/${uuid}/sharing$`), new RegExp(`^journey/${uuid}/consent$`), /^support\/preferences$/, new RegExp(`^support/invitations/${uuid}/permission$`),
    new RegExp(`^support/actions/${uuid}/feedback$`), new RegExp(`^dashboard/entries/${uuid}$`), /^me\/consents\/(voice_processing|conversational_ai|confirmed_history_context)$/],
};

async function forward(request: Request, { params }: { params: Promise<{ operation: string[] }> }) {
  const operation = (await params).operation.join("/");
  const method = request.method as keyof typeof routes;
  if (!routes[method]?.some((pattern) => pattern.test(operation))) return new Response(null, { status: 404 });
  // Next can normalize its internal request URL to localhost while the browser
  // uses 127.0.0.1. Bind writes to the HTTP host and scheme the app serves.
  const targetOrigin = `${new URL(request.url).protocol}//${request.headers.get("host")}`;
  if (method !== "GET" && request.headers.get("origin") !== targetOrigin) {
    return Response.json({ error: { message: "The request must come from the HerCircle page." } }, { status: 403 });
  }
  const auth = await sessionClient(true);
  const { data: { session } } = await auth.auth.getSession();
  if (!session) return Response.json({ error: { message: "Sign in to continue." } }, { status: 401 });
  try {
    const headers: Record<string, string> = { Authorization: `Bearer ${session.access_token}` };
    if ((operation.endsWith("/speech") || operation === "journey/chat/greeting") && request.headers.get("accept") === "audio/x-hercircle-pcm") {
      headers.Accept = "audio/x-hercircle-pcm";
    }
    let body: Uint8Array<ArrayBuffer> | undefined;
    let uploadTiming = "";
    const contentType = request.headers.get("content-type");
    if (method !== "GET" && contentType) {
      const max = ["voice/transcriptions", "journey/transcription"].includes(operation) ? 5 * 1024 * 1024 + 16384 : 128 * 1024;
      const uploadStarted = performance.now();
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
      if (operation === "voice/transcriptions") {
        uploadTiming = `upload_read;dur=${(performance.now() - uploadStarted).toFixed(2)}`;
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
    const days = new URL(request.url).searchParams.get("days");
    if (operation.startsWith("clinical/patients/") && days && ["7", "30", "90"].includes(days)) target.searchParams.set("days", days);
    if (operation.startsWith("employer/")) {
      const query = new URL(request.url).searchParams;
      const quarter = query.get("quarter");
      if (query.size !== 1 || !quarter || !/^\d{4}-(01|04|07|10)-01$/.test(quarter)) {
        return Response.json({ error: { message: "Choose a reporting quarter from the dashboard." } }, { status: 422 });
      }
      target.searchParams.set("quarter", quarter);
    }
    const upstream = await fetch(target, {
      method, headers, body, cache: "no-store", signal: AbortSignal.any([request.signal, AbortSignal.timeout(90_000)]),
      redirect: "error",
    });
    const timing = [uploadTiming, upstream.headers.get("Server-Timing")].filter(Boolean).join(", ");
    return new Response(upstream.body, { status: upstream.status, headers: {
      ...(timing ? { "Server-Timing": timing } : {}),
      ...(upstream.headers.has("Content-Disposition") ? { "Content-Disposition": upstream.headers.get("Content-Disposition")! } : {}),
      "Content-Type": upstream.headers.get("content-type") ?? "application/json",
      "Cache-Control": "no-store",
    } });
  } catch {
    return Response.json({ error: { message: "The check-in service could not be reached. Try again." } }, { status: 503 });
  }
}

export { forward as GET, forward as POST, forward as PUT, forward as DELETE };
