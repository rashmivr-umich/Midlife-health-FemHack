import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, role: "patient" | "family") {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(`${role}@example.com`);
  await page.getByLabel("Password").fill("browser-test-only");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/${role}$`));
}

test("patient previews individual observations, supporter reads approved themes and deletes private chat", async ({ browser }) => {
  const maya = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const alex = await browser.newContext({ viewport: { width: 320, height: 760 } });
  try {
    const patient = await maya.newPage();
    const family = await alex.newPage();
    const id = "10000000-0000-4000-8000-000000000000";
    let invitation = "pending";
    let published = false;
    let chat: { question: string; answer: string }[] = [];
    const card = { id: "sleep", title: "Sleep and fatigue", category: "Symptoms", text: "Ask what would help.",
      reading_minutes: 1, source_url: "https://www.nhs.uk/", source_checked_on: "2026-12-06",
      clinical_review: "Pending", related: [] };
    function summary(shared: boolean) {
      return { window_start: "2026-11-30", window_end: "2026-12-06", last_observation: shared ? "2026-12-06" : null,
        updated_at: null, themes: shared ? [{ code: "sleep", label: "Interrupted sleep" }] : [],
        history: [], improvements: [], suggestions: ["Ask whether a break would help."], articles: ["sleep"] };
    }
    for (const [page, actor] of [[patient, "patient"], [family, "family"]] as const) {
      await page.route(/\/api\/checkin\/(journey|support)(\/|$)/, async (route) => {
        const path = new URL(route.request().url()).pathname;
        const method = route.request().method();
        const body = route.request().postDataJSON();
        if (path.endsWith("/accept_invite")) { invitation = "accepted"; return route.fulfill({ json: { id } }); }
        if (path.endsWith("/revoke")) { invitation = "revoked"; return route.fulfill({ json: { id } }); }
        if (path.endsWith("/preview")) {
          if (method === "POST") {
            expect(body.observations).toEqual(["sleep"]);
            return route.fulfill({ json: summary(true) });
          }
          return route.fulfill({ json: {
            summary: summary(published), categories: published ? ["sleep"] : [], selected: published ? ["sleep"] : [],
            candidates: [{ ref: "sleep", category: "sleep", label: "Interrupted sleep", day: "2026-12-06" },
                         { ref: "unapproved", category: "sleep", label: "Fatigue", day: "2026-12-05" }],
          } });
        }
        if (path.endsWith("/consent")) {
          expect(body.observations).toEqual(["sleep"]); published = true;
          return route.fulfill({ json: { saved: true } });
        }
        if (path.endsWith("/summary")) return route.fulfill({ json: summary(published) });
        if (path.endsWith("/chat")) {
          if (method === "POST") chat = [...chat, { question: body.text, answer: "Try asking what would feel helpful." }];
          if (method === "DELETE") { chat = []; return route.fulfill({ json: { cleared: true } }); }
          return route.fulfill({ json: { turns: chat } });
        }
        return route.fulfill({ json: {
          actor, articles: [card], connections: invitation === "revoked" && actor === "family" ? [] : [{
            id, patient_id: "patient", recipient_id: "family", patient_name: "Maya Demo", supporter_name: "Alex Demo",
            relationship_type: "friend", state: invitation, relationship_id: id,
          }],
        } });
      });
    }
    await login(family, "family");
    await family.getByRole("button", { name: "Accept invitation" }).click();
    await expect(family.getByText("There are no dated shared observations for this week.")).toBeVisible();
    await login(patient, "patient");
    await patient.getByRole("link", { name: "My Support Circle" }).click();
    await patient.getByRole("button", { name: "Sleep and energy" }).click();
    await patient.getByText("Fine-tune entries · 2 selected").click();
    await patient.getByRole("button", { name: "Exclude Fatigue · 2026-12-05" }).click();
    await patient.getByRole("button", { name: "Preview changes" }).click();
    await expect(patient.getByRole("region", { name: "Proposed shared summary" })).toContainText("Interrupted sleep");
    expect(published).toBe(false);
    await patient.getByRole("button", { name: "Save sharing choices" }).click();
    await expect(patient.getByText("Sharing preferences saved.")).toBeVisible();
    await family.reload();
    await expect(family.getByText("Interrupted sleep", { exact: true })).toBeVisible();
    await expect(family.getByText("Fatigue", { exact: true })).toHaveCount(0);
    expect(await family.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await family.getByRole("button", { name: "Sleep and fatigue", exact: true }).click();
    await expect(family.getByRole("article", { name: "Sleep and fatigue" })).toContainText("Ask what would help.");
    await family.goto("/family/assistant");
    await family.getByRole("textbox", { name: "Your message" }).fill("What can I say?");
    await family.getByRole("button", { name: "Send", exact: true }).click();
    await expect(family.getByRole("list", { name: "Your conversation" })).toContainText("Try asking");
    await family.reload();
    await expect(family.getByRole("list", { name: "Your conversation" })).not.toContainText("Try asking");
    await family.getByRole("button", { name: "Delete history" }).click();
    await family.getByRole("button", { name: "Confirm deletion" }).click();
    await expect(family.getByRole("list", { name: "Your conversation" })).not.toContainText("Try asking");
    await patient.getByRole("button", { name: "Revoke access" }).click();
    await expect(patient.getByText("Alex · friend · revoked")).toBeVisible();
    await family.goto("/family");
    await expect(family.getByText("No people connected yet.")).toBeVisible();
    await expect(family.getByText("Interrupted sleep", { exact: true })).toHaveCount(0);
  } finally {
    await Promise.all([maya.close(), alex.close()]);
  }
});

test("Alex can talk hands-free and end on a spoken command", async ({ page }) => {
  await page.addInitScript(() => {
    class Recorder {
      static isTypeSupported() { return true; }
      state = "inactive";
      ondataavailable?: (event: { data: Blob }) => void;
      onstop?: () => void;
      start() { this.state = "recording"; }
      stop() {
        this.state = "inactive";
        this.ondataavailable?.({ data: new Blob(["fictional"], { type: "audio/webm" }) });
        this.onstop?.();
      }
    }
    class Context {
      currentTime = 0;
      destination = {};
      createBuffer(_: number, size: number, rate: number) {
        return { duration: size / rate, getChannelData: () => new Float32Array(size) };
      }
      createBufferSource() {
        const source = { onended: () => {}, connect() {}, disconnect() {}, stop() { source.onended(); }, start() {
          document.body.dataset.spoken = "streamed";
          setTimeout(() => source.onended(), 20);
        } };
        return source;
      }
      async resume() {}
      async close() {}
      createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
      createAnalyser() {
        let samples = 0;
        return { fftSize: 8, getFloatTimeDomainData(buffer: Float32Array) {
          buffer.fill(samples++ < 5 ? 0.15 : 0);
        } };
      }
    }
    Object.defineProperty(window, "AudioContext", { value: Context });
    Object.defineProperty(window, "MediaRecorder", { value: Recorder });
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => ({ getTracks: () => [{ stop() {} }] }),
    });

  });
  let releaseReply: () => void = () => undefined;
  const replyReady = new Promise<void>((resolve) => { releaseReply = resolve; });
  let greeted = false;
  let sent = 0;
  let transcribed = 0;
  await page.route("**/api/checkin/journey/**", async (route) => {
    if (route.request().url().endsWith("/chat/greeting")) {
      greeted = true;
      expect(route.request().headers().accept).toBe("audio/x-hercircle-pcm");
      return route.fulfill({ contentType: "audio/x-hercircle-pcm", body: Buffer.alloc(3840) });
    }
    if (route.request().url().endsWith("/transcription")) {
      expect(greeted).toBe(true);
      expect(await page.locator("body").getAttribute("data-spoken")).toBe("streamed");
      expect(route.request().headers()["content-type"]).toContain("multipart/form-data");
      return route.fulfill({ json: { text: transcribed++ === 0 ? "How can I help?" : "I’m done." } });
    }
    if (route.request().url().endsWith("/chat/speech")) {
      expect(route.request().postDataJSON()).toEqual({ revision: "example-revision" });
      expect(route.request().headers().accept).toBe("audio/x-hercircle-pcm");
      return route.fulfill({ contentType: "audio/x-hercircle-pcm", body: Buffer.alloc(3840) });
    }
    if (route.request().method() === "POST") {
      sent++;
      expect(route.request().postDataJSON().text).toBe("How can I help?");
      await replyReady;
      return route.fulfill({ json: { revision: "example-revision", turns: [
        { question: "Earlier question", answer: "Earlier reply" },
        { question: "How can I help?", answer: "Ask what she would welcome." },
      ] } });
    }
    return route.fulfill({ json: { turns: [{ question: "Earlier question", answer: "Earlier reply" }] } });
  });
  await login(page, "family");
  await page.goto("/family/assistant");
  await expect(page.getByText("Earlier reply")).toHaveCount(0);
  expect(await page.locator("body").getAttribute("data-spoken")).toBeNull();
  await page.getByRole("button", { name: "Talk", exact: true }).click();
  await page.getByRole("button", { name: "Start voice conversation" }).click();
  const transcript = page.getByRole("list", { name: "Your conversation" });
  try {
    await expect(transcript).toContainText("How can I help?");
    await expect(transcript).not.toContainText("Ask what she would welcome.");
  } finally {
    releaseReply();
  }
  await expect(transcript).toContainText("Ask what she would welcome.");
  await expect(transcript).not.toContainText("Earlier reply");
  await expect(page.getByRole("button", { name: "Start voice conversation" })).toBeVisible({ timeout: 10000 });
  expect(greeted).toBe(true);
  expect(sent).toBe(1);
  expect(transcribed).toBe(2);
});
