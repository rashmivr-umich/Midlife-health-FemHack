import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, role: "patient" | "clinician") {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(`${role}@example.com`);
  await page.getByLabel("Password").fill("browser-test-only");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/${role}$`));
}

test("clinical invitation, patient preview, clinician date window, report and revoked access", async ({ browser }) => {
  const clinicContext = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 800 } });
  const patientContext = await browser.newContext({ viewport: { width: 390, height: 820 } });
  try {
    const clinic = await clinicContext.newPage();
    const patient = await patientContext.newPage();
    const id = "10000000-0000-4000-8000-000000000000";
    const practice = { id: "20000000-0000-4000-8000-000000000000", name: "Lavender Care" };
    let state = "";
    let shared = false;
    let briefRequests = 0;
    const entry = { id: "sleep", kind: "sleep", label: "Fictional patient sleep", observed_on: "2026-12-07",
      created_at: "2026-12-07T12:00:00Z", source: "manual", details: { hours: 6, interruptions: 0 }, version: null, private: false };
    function snapshot(days: string) {
      return { patient: "Maya", stage: null, scopes: ["sleep", "reports", "brief_ai"], window_start: days === "7" ? "2026-12-01" : "2026-11-08",
        window_end: "2026-12-07", last_checkin: null, appointment_on: null, entries: [entry], patterns: [], cycle_intervals: [],
        brief: { ai: false, generated_at: "2026-12-07T12:00:00Z", facts: [entry], topics: [], trends: [], missing: [] } };
    }
    for (const [page, role] of [[clinic, "clinician"], [patient, "patient"]] as const) {
      await page.route("**/api/checkin/clinical/**", async (route) => {
        const url = new URL(route.request().url());
        const path = url.pathname;
        const actor = role === "patient";
        const row = { id, patient: "Maya", clinician: "Dr. Rivera", practice: practice.name,
          workspace_id: practice.id, state, scopes: shared ? ["sleep", "reports"] : [], appointment_on: null,
          observations: 1, changes: [], brief_available: true };
        if (path.endsWith("/practice")) return route.fulfill({ json: {
          practices: [practice], connections: state && state !== "revoked" ? [row] : [], roster: shared ? [row] : [],
        } });
        if (path.endsWith("/patient")) return route.fulfill({ json: { practices: [], connections: state ? [row] : [] } });
        if (path.endsWith("/invite")) { expect(actor).toBe(false); state = "pending"; }
        if (path.endsWith("/accept")) { expect(actor).toBe(true); state = "accepted"; }
        if (path.endsWith("/preview")) {
          expect(actor).toBe(true); expect(shared).toBe(false);
          return route.fulfill({ json: snapshot("30") });
        }
        if (path.endsWith("/sharing")) { expect(actor).toBe(true); shared = true; }
        if (path.endsWith("/revoke")) { expect(actor).toBe(true); shared = false; state = "revoked"; }
        if (path.endsWith("/brief")) {
          expect(actor).toBe(false);
          expect(shared).toBe(true);
          briefRequests += 1;
          if (briefRequests === 1) return route.fulfill({ status: 503, json: { error: { message: "Briefing service is temporarily unavailable." } } });
          return route.fulfill({ json: { ...snapshot("30").brief, ai: true, topics: ["Sleep disruptions and energy"] } });
        }
        if (path.endsWith(`/patients/${id}`) || path.endsWith("/report")) {
          if (!shared || actor) return route.fulfill({ status: 404, json: { error: { message: "Sharing revoked." } } });
          if (path.endsWith("/report")) return route.fulfill({ contentType: "application/pdf", body: "%PDF-1.7" });
          return route.fulfill({ json: snapshot(url.searchParams.get("days") ?? "30") });
        }
        return route.fulfill({ json: { id } });
      });
    }

    await login(clinic, "clinician");
    await clinic.getByLabel("Patient’s HerCircle email").fill("patient@example.com");
    await clinic.getByRole("button", { name: "Send invitation" }).click();
    await expect(clinic.getByText("1 awaiting a response")).toBeVisible();
    await login(patient, "patient");
    await patient.getByRole("link", { name: "My Healthcare Provider" }).click();
    await patient.getByRole("button", { name: "Accept invitation" }).click();
    await patient.getByRole("button", { name: "Manage sharing" }).click();
    await patient.getByRole("button", { name: "Sleep and energy", exact: true }).click();
    await patient.getByRole("button", { name: "Downloadable reports", exact: true }).click();
    await patient.getByRole("button", { name: "Preview shared records" }).click();
    await expect(patient.getByRole("region", { name: "Clinical sharing preview" })).toContainText("Fictional patient sleep");
    expect(shared).toBe(false);
    await patient.getByRole("button", { name: "Save sharing choices" }).click();
    await expect(patient.getByText("Sharing choices saved.")).toBeVisible();
    await clinic.reload();
    await clinic.getByLabel("Search patients").fill("No match");
    await expect(clinic.getByText("No matching patients.")).toBeVisible();
    await clinic.getByLabel("Search patients").fill("Maya");
    await clinic.getByRole("link", { name: /Maya/ }).click();
    await expect(clinic.getByRole("heading", { name: "Pre-visit briefing" })).toBeVisible();
    await expect(clinic.getByRole("region", { name: "Patient trends" })).toContainText("Sleep duration · hours");
    await expect(clinic.getByText("Fictional patient sleep")).toBeHidden();
    const briefing = clinic.locator("#pre-visit");
    await clinic.getByRole("button", { name: "Generate AI briefing", exact: true }).click();
    await expect(briefing.getByRole("alert")).toHaveText("Briefing service is temporarily unavailable.");
    await clinic.getByRole("button", { name: "Generate AI briefing", exact: true }).click();
    await expect(briefing.getByRole("status")).toHaveText("AI briefing updated.");
    await expect(clinic.getByRole("list", { name: "Discussion topics" })).toContainText("Sleep disruptions and energy");
    await clinic.getByText("View source observations", { exact: true }).click();
    await expect(clinic.getByText("Fictional patient sleep")).toBeVisible();
    await clinic.getByLabel("Observation window").selectOption("7");
    await expect(clinic.getByText(/Dec 1, 2026 through Dec 7, 2026/)).toBeVisible();
    const download = clinic.waitForEvent("download");
    await clinic.getByRole("button", { name: "Download printable PDF" }).click();
    expect((await download).suggestedFilename()).toBe("hercircle-pre-visit.pdf");
    await clinic.setViewportSize({ width: 390, height: 820 });
    await clinic.getByLabel("Patient section").selectOption("sleep");
    await expect(clinic.getByRole("heading", { name: "Historical trends" })).toBeVisible();
    await patient.getByRole("button", { name: "Revoke access" }).click();
    await expect(patient.getByText("Lavender Care · revoked")).toBeVisible();
    await clinic.reload();
    await expect(clinic.getByText("Sharing revoked.")).toBeVisible();
  } finally {
    await Promise.all([clinicContext.close(), patientContext.close()]);
  }
});
