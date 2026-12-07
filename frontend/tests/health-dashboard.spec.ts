import { expect, test } from "@playwright/test";

test("patient opens all health modules and edits tracking data beside confirmed voice observations", async ({ page }) => {
  const date = new Date().toISOString().slice(0, 10);
  const voice = { id: "voice:0", kind: "sleep", label: "Night sweats", observed_on: null, created_at: `${date}T00:00:00Z`,
    details: { timing: "historical", presence: "present" }, source: "voice", private: false, version: null };
  type Manual = { id: string; label: string; kind: string; observed_on: string; details: Record<string, number>; private: boolean;
                  source: string; source_ref: null; version: number; created_at: string };
  let manual: Manual | null = null;
  let failWindow = true;
  let releaseEmptyWindow: () => void = () => undefined;
  const emptyWindow = new Promise<void>((resolve) => { releaseEmptyWindow = resolve; });
  await page.route("**/api/checkin/dashboard**", async (route) => {
    const url = new URL(route.request().url());
    const method = route.request().method();
    if (url.pathname.endsWith("/modules/sleep-energy")) {
      if (url.searchParams.get("days") === "30") {
        if (failWindow) {
          failWindow = false;
          return route.fulfill({ status: 503, json: { error: { message: "History is unavailable." } } });
        }
        await emptyWindow;
        return route.fulfill({ json: { entries: [], cycle_intervals: [], symptom_overlay: [], truncated: false } });
      }
      return route.fulfill({ json: { entries: manual ? [manual, voice] : [voice], cycle_intervals: [], symptom_overlay: [], truncated: false } });
    }
    if (url.pathname.endsWith("/entries") && method === "POST") {
      manual = { ...route.request().postDataJSON(), source: "manual", source_ref: null, version: 1, created_at: `${date}T00:00:00Z` };
      return route.fulfill({ status: 201, json: manual });
    }
    if (manual && url.pathname.endsWith(`/entries/${manual.id}`) && method === "PUT") {
      const body = route.request().postDataJSON();
      expect(body.version).toBe(1);
      manual = { ...manual, ...body, version: 2 };
      return route.fulfill({ json: manual });
    }
    if (manual && url.pathname.endsWith(`/entries/${manual.id}`) && method === "DELETE") {
      expect(url.searchParams.get("version")).toBe("2");
      manual = null;
      return route.fulfill({ status: 204 });
    }
    if (url.pathname.endsWith("/import")) {
      const body = route.request().postDataJSON();
      expect(body.format).toBe("csv");
      return route.fulfill({ json: { inserted: 1, duplicates: 1, conflicts: 0 } });
    }
    return route.fulfill({ json: { counts: {}, patterns: [], visit_entries: [], window_start: date, window_end: date, truncated: false,
      cycle_intervals: [{ start: "2026-09-01", next_start: "2026-10-02", days: 31 }] } });
  });
  await page.goto("/login");
  await page.getByLabel("Email address").fill("patient@example.com");
  await page.getByLabel("Password").fill("browser-test-only");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/patient$/);
  const modules = page.getByRole("region", { name: "Health modules" });
  await expect(modules.getByRole("link")).toHaveCount(6);
  await expect(page.getByRole("list", { name: "Observed cycle intervals" })).toContainText("31 days");
  await expect(page.getByRole("button", { name: "Start check-in" })).toBeVisible();
  await modules.getByRole("link", { name: /Sleep & Energy/ }).click();
  await expect(page.getByRole("heading", { name: "Sleep & Energy" })).toBeVisible();
  await expect(page.getByText("Night sweats", { exact: true })).toBeVisible();
  await expect(page.getByText(/occurrence date unknown.*voice/)).toBeVisible();
  await page.getByLabel("Observation date", { exact: true }).fill(date);
  await page.getByLabel("Observation name", { exact: true }).fill("Fictional sleep log");
  await page.getByLabel("Sleep duration (hours)", { exact: true }).fill("6.5");
  await page.getByRole("button", { name: "Save observation" }).click();
  await expect(page.getByText("Entry saved.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Fictional sleep log" })).toBeVisible();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Sleep duration (hours)", { exact: true }).fill("7");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Entry updated.")).toBeVisible();
  await page.getByLabel("Synthetic file").setInputFiles({
    name: "fictional.csv", mimeType: "text/csv", buffer: Buffer.from("kind,observed_on,label\nsleep,2026-12-06,Synthetic\n"),
  });
  await page.getByRole("button", { name: "Import records" }).click();
  await expect(page.getByText("Imported 1. Skipped 1 duplicates and 0 conflicting records.")).toBeVisible();
  await page.reload();
  await page.getByText("View chart values as a table").click();
  await expect(page.getByRole("cell", { name: "7", exact: true })).toBeVisible();
  await page.getByLabel("History window").selectOption("30");
  await expect(page.getByRole("alert").filter({ hasText: "History is unavailable." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Fictional sleep log" })).toHaveCount(0);
  await page.getByLabel("History window").selectOption("90");
  await expect(page.getByText("History is unavailable.")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Fictional sleep log" })).toBeVisible();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await page.getByRole("button", { name: "Confirm removal" }).click();
  await expect(page.getByRole("heading", { name: "Fictional sleep log" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText("Night sweats", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Fictional sleep log" })).toHaveCount(0);
  await page.getByLabel("History window").selectOption("30");
  try {
    await expect(page.getByText("Loading health history…")).toBeVisible();
  } finally {
    releaseEmptyWindow();
  }
  await expect(page.getByText("No observations in this time window.")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("patient can log a mood from the homepage and see the updated daily summary", async ({ page }) => {
  const date = new Date().toISOString().slice(0, 10);
  let mood: number | null = null;
  await page.route(/\/api\/checkin\/dashboard(?:\/entries)?$/, async (route) => {
    if (route.request().method() === "POST") {
      const body = route.request().postDataJSON();
      expect(body.kind).toBe("mood");
      expect(body.observed_on).toBe(date);
      mood = body.details.mood;
      return route.fulfill({ status: 201, json: { id: body.id } });
    }
    const today = { date, mood, sleep_hours: null, energy: null, symptoms: [] };
    return route.fulfill({ json: { counts: {}, patterns: [], visit_entries: [], truncated: false,
      snapshot: { yesterday: { ...today, mood: 3, sleep_hours: 6 }, today, week: [today] } } });
  });
  await page.goto("/login");
  await page.getByLabel("Email address").fill("patient@example.com");
  await page.getByLabel("Password").fill("browser-test-only");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  const orb = page.getByRole("button", { name: "Start check-in" });
  const yesterday = page.getByRole("heading", { name: "Yesterday" });
  await expect(yesterday).toBeVisible();
  expect((await orb.boundingBox())!.y).toBeLessThan((await yesterday.boundingBox())!.y);
  await page.getByRole("button", { name: "Good", exact: true }).click();
  await expect(page.getByText("Logged: Good.")).toBeVisible();
  await expect(page.getByRole("list", { name: "Mood over the last 7 days" })).toContainText("7/10");
  await page.reload();
  await expect(page.getByRole("button", { name: "Good", exact: true })).toHaveAttribute("aria-pressed", "true");
});
