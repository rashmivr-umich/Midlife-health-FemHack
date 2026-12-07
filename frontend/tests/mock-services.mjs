import { createServer } from "node:http";
import { createHmac } from "node:crypto";

const port = 4310;
const accounts = ["patient", "family", "clinician", "employer"];
const tokenKey = "only-used-in-playwright";
const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

function account(role) {
  return { id: `e4070477-070d-4031-b568-543111a3810${accounts.indexOf(role)}`, email: `${role}@example.com`,
    aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-12-06T00:00:00Z" };
}
function issue(role) {
  const user = account(role);
  const unsigned = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, aud: user.aud, exp: Math.floor(Date.now() / 1000) + 3600, demo_role: role })}`;
  return `${unsigned}.${createHmac("sha256", tokenKey).update(unsigned).digest("base64url")}`;
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${port}`);
  const send = (status, value) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(value));
  };
  if (url.pathname === "/auth/v1/token") {
    let body = "";
    for await (const chunk of req) body += chunk;
    const { email, password } = JSON.parse(body);
    const role = accounts.find((name) => email === `${name}@example.com`);
    if (!role || password !== "browser-test-only") {
      return send(400, { code: "invalid_credentials", message: "Invalid login credentials" });
    }
    return send(200, { user: account(role), access_token: issue(role), refresh_token: `refresh-${role}`,
      token_type: "bearer", expires_in: 3600 });
  }
  const encoded = req.headers.authorization?.split(".")[1];
  const role = encoded && JSON.parse(Buffer.from(encoded, "base64url").toString()).demo_role;
  if (url.pathname === "/auth/v1/user" && accounts.includes(role)) return send(200, account(role));
  if (url.pathname === "/auth/v1/logout" && accounts.includes(role)) return send(200, {});
  if (url.pathname === "/api/v1/me" && accounts.includes(role)) return send(200, {
    roles: [role], profile: { preferred_name: role === "patient" ? "Maya Demo" : "Synthetic demo" },
  });
  if (url.pathname === "/api/v1/dashboard" && role === "patient") {
    return send(200, { counts: {}, patterns: [], visit_entries: [], truncated: false });
  }
  if (url.pathname === "/api/v1/employer" && role === "employer") return send(200, []);
  return send(401, { code: "bad_jwt", message: "No valid test session" });
}).listen(port, "127.0.0.1");
