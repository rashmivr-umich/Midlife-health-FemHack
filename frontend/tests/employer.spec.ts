import { expect, test } from "@playwright/test";

const organization = "10000000-0000-4000-8000-000000000000";

test("employer sees period charts, aggregate suppression, benefits, and report download", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const name = "Cream & Plum Demo Employer";
  const periods = ["2026-07-01", "2026-01-01"];
  const tally = (quarter: string, early: boolean) => ({
    month_start: quarter, eligible: 240, enrolled: early ? null : 120, engaged: early ? null : 91,
    adoption: early ? null : 50, engagement: early ? null : 75.8,
  });
  await page.route("**/api/checkin/employer**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/employer")) {
      return route.fulfill({ json: [{ id: organization, name, quarters: periods }] });
    }
    const quarter = url.searchParams.get("quarter") ?? "";
    expect(periods).toContain(quarter);
    if (url.pathname.endsWith("/report")) {
      expect(quarter).toBe("2026-01-01");
      return route.fulfill({ contentType: "application/pdf", headers: {
        "Content-Disposition": 'attachment; filename="hercircle-quarterly-wellness.pdf"',
      }, body: "%PDF-1.7" });
    }
    const early = quarter === "2026-01-01";
    const survey = { percent: early ? null : 59.6, respondents: early ? null : 94, status: early ? "suppressed" : "available" };
    return route.fulfill({ json: {
      synthetic: true, organization: name, quarter_start: quarter, quarter_end: early ? "2026-03-31" : "2026-09-30",
      minimum_cohort: 10, metrics: tally(quarter, early), trend: [tally(quarter, early)], satisfaction: survey,
      survey: { challenges: [{ key: "fatigue", label: "Fatigue", ...survey }],
        accommodations: [{ key: "rest", label: "Rest breaks", ...survey }], resources: [{ key: "guides", label: "Guides", ...survey }] },
      recommendations: [{ title: "Flexible working", action: "Offer shift swaps.", evidence: early ? null : 45 }],
      benefits: { enrollment_code: "WORKWELL-DEMO", term_start: "2026-01-01", term_end: "2026-12-31" },
    } });
  });

  await page.goto("/employer");
  await page.getByLabel("Email address").fill("employer@example.com");
  await page.getByLabel("Password").fill("browser-test-only");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Enrollment and adoption" })).toBeVisible();
  await expect(page.locator(".recharts-surface").first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Workplace challenges" })).toContainText("59.6%");
  await page.getByRole("link", { name: "Benefits", exact: true }).click();
  await expect(page).toHaveURL(/#work-benefits$/);
  await expect(page.getByText("WORKWELL-DEMO", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Education", exact: true }).click();
  await expect(page.getByRole("link", { name: /Menopause awareness for managers/ })).toBeVisible();
  const period = page.getByLabel("Reporting period");
  await period.focus();
  await period.selectOption("2026-01-01");
  await expect(period).toBeFocused();
  const challenge = page.getByRole("region", { name: "Workplace challenges" });
  await expect(challenge).toContainText("Survey results withheld");
  await expect(challenge).not.toContainText("59.6%");
  await expect(challenge).not.toContainText("94 responses");

  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Quarterly report PDF" }).click();
  expect((await download).suggestedFilename()).toBe("hercircle-quarterly-wellness.pdf");
  const invalid = await page.request.get("/api/checkin/employer/" + organization + "?quarter=2026-01-01&department=ops");
  expect(invalid.status()).toBe(422);
  await page.setViewportSize({ width: 360, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});
