import { expect, test } from "@playwright/test";

for (const [role, heading] of [
  ["patient", "Maya"], ["family", "Your support circle"],
  ["clinician", "Your clinic workspace"], ["employer", "Your organization workspace"],
]) {
  test(`${role} signs in, sees only the assigned portal and signs out`, async ({ page }) => {
    await page.goto(`/${role}`);
    await expect(page).toHaveURL(/\/login$/);
    await page.getByLabel("Email address").fill(`${role}@example.com`);
    await page.getByLabel("Password").fill("browser-test-only");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/${role}$`));
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    if (role === "patient") {
      await expect(page.getByRole("navigation", { name: "Your portals" })).toHaveCount(0);
      await expect(page.getByText("Synthetic demo", { exact: true })).toHaveCount(0);
    } else {
      await expect(page.getByText(role === "family" ? "HerCircle Together" : role === "clinician" ? "HerCircle Clinical · Synthetic demo" : "HerCircle at Work", { exact: true })).toBeVisible();
    }
    await page.reload();
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    expect(await page.evaluate(() => document.cookie)).not.toContain("auth-token");
    await page.goto(role === "patient" ? "/family" : "/patient");
    await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto(`/${role}`);
    await expect(page).toHaveURL(/\/login$/);
  });
}

test("invalid credentials show an accessible error", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/login");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Email address")).toBeFocused();
  await page.getByLabel("Email address").fill("patient@example.com");
  await page.getByLabel("Password").fill("incorrect");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.locator("form").getByRole("alert")).toHaveText("The email or password is incorrect.");
});


test("check-in proxy accepts its browser host and rejects cross-origin writes", async ({ request, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const endpoint = "/api/checkin/conversations";
  const own = await request.post(endpoint, { headers: { origin } });
  expect(own.status()).toBe(401); // Origin passed, so session validation ran.
  for (const wrong of ["https://unrelated.example", "null"]) {
    const denied = await request.post(endpoint, { headers: { origin: wrong } });
    expect(denied.status()).toBe(403);
  }
});
