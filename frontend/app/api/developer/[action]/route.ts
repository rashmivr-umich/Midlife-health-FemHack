import { notFound } from "next/navigation";

async function forward(request: Request, params: { params: Promise<{ action: string }> }) {
  if (process.env.NODE_ENV !== "development" || !["localhost", "127.0.0.1", "[::1]"].includes(new URL(request.url).hostname)) notFound();
  const { action } = await params.params;
  const key = request.headers.get("x-developer-key");
  if (!key || !["prompts", "run", "speech"].includes(action)
      || request.method !== (action === "prompts" ? "GET" : "POST")
      || (request.method === "POST" && request.headers.get("origin") !== new URL(request.url).origin)) notFound();
  try {
    const body = request.method === "POST" ? await request.text() : undefined;
    if (body && body.length > 16000) return new Response(null, { status: 413 });
    const upstream = await fetch(new URL(`/api/v1/developer/${action}`, process.env.HERCIRCLE_API_URL ?? "http://127.0.0.1:8000"), {
      method: request.method, headers: { "x-developer-key": key, "Content-Type": "application/json" },
      body, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(45_000),
    });
    return new Response(upstream.body, { status: upstream.status, headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "application/json", "Cache-Control": "no-store",
    } });
  } catch {
    return new Response(null, { status: 503 });
  }
}

export { forward as GET, forward as POST };
