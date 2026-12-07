import { expect, test } from "@playwright/test";

const id = "11111111-1111-4111-8111-111111111111";
const intro = { id, text: "", reply: "How have you been feeling today?", kind: "ordinary" };
const observation = {
  category: "symptom", label: "hot flashes", presence: "present", timing: "current", frequency: null,
  severity: null, severity_scale: null, duration: null, onset: null, details: null,
  evidence: "Today I had hot flashes.", turn_id: id,
};

test("patient completes microphone and text check-in, uses fallback, edits and confirms", async ({ page }) => {
  await page.addInitScript(() => {
    class FakeRecorder extends EventTarget {
      static isTypeSupported() { return true; }
      state = "inactive";
      mimeType = "audio/webm";
      ondataavailable?: (event: { data: Blob }) => void;
      onstop?: () => void;
      start() { this.state = "recording"; }
      stop() {
        this.state = "inactive";
        this.ondataavailable?.({ data: new Blob(["synthetic"], { type: "audio/webm" }) });
        this.onstop?.();
      }
    }
    Object.defineProperty(window, "MediaRecorder", { value: FakeRecorder });
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => {
        if (document.documentElement.dataset.denyMicrophone) throw new DOMException("Denied", "NotAllowedError");
        return new MediaStream();
      },
    });
    Object.defineProperty(window.speechSynthesis, "speak", { value: () => undefined });
  });
  const turns = [intro];
  await page.route("**/api/checkin/**", async (route) => {
    const name = new URL(route.request().url()).pathname;
    if (name.endsWith("/dashboard")) return route.continue();
    if (name.includes("/consents/")) return route.fulfill({ json: { granted: true } });
    if (name.endsWith("/speech")) return route.fulfill({ status: 429 });
    if (name.endsWith("/transcriptions")) {
      expect(route.request().headers()["content-type"]).toContain("multipart/form-data");
      return route.fulfill({ json: { text: "Today I had hot flashes." } });
    }
    if (name.endsWith("/turns")) {
      const payload = route.request().postDataJSON();
      turns.push({ ...intro, id: String(turns.length), text: payload.text, reply: "How did that affect you?" });
    }
    if (name.endsWith("/confirm")) {
      const data = route.request().postDataJSON();
      expect(data.observations[0].label).toBe("Warm flushes");
      return route.fulfill({ json: { observations: data.observations } });
    }
    return route.fulfill({ json: { id, version: 3, turns, observations: name.endsWith("/finish") ? [observation] : [] } });
  });
  await page.goto("/login");
  await page.getByLabel("Email address").fill("patient@example.com");
  await page.getByLabel("Password").fill("browser-test-only");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("heading", { name: "Voice check-in" }).waitFor();
  await page.getByText("Set up voice", { exact: true }).click();
  await page.getByLabel("Hands-free voice turns").uncheck();
  await page.getByLabel(/Allow audio processing/).click();
  await expect(page.getByLabel(/Allow audio processing/)).toBeChecked();
  await page.getByLabel(/Allow AI processing/).click();
  await expect(page.getByLabel(/Allow AI processing/)).toBeChecked();
  const orb = page.getByRole("button", { name: "Start check-in" });
  await expect(orb).toHaveAttribute("data-motion", "idle");
  await orb.press("Enter");
  await expect(page.getByText("How have you been feeling today?")).toBeVisible();
  await expect(page.getByText(/Audio could not play/)).toBeVisible();
  await page.getByRole("button", { name: "Use device voice" }).click();
  await page.getByRole("button", { name: "Stop playback" }).click();
  await expect(page.getByRole("status")).toHaveText("Awaiting response");
  await page.getByRole("button", { name: "Record response" }).click();
  await expect(page.getByRole("status")).toHaveText("Listening");
  const stopRecording = page.getByRole("button", { name: "Stop recording" });
  await expect(stopRecording).toHaveAttribute("data-motion", "listening");
  await stopRecording.click();
  await expect(page.getByLabel("Review your transcript")).toHaveValue("Today I had hot flashes.");
  await page.getByRole("button", { name: "Send response" }).click();
  await expect(page.getByText("How did that affect you?")).toBeVisible();
  await page.evaluate(() => { document.documentElement.dataset.denyMicrophone = "yes"; });
  await page.getByRole("button", { name: "Record response" }).click();
  await expect(page.getByText(/Microphone access was denied/)).toBeVisible();
  await page.getByLabel("Type your response").fill("It woke me up.");
  await page.getByRole("button", { name: "Send response" }).click();
  await expect(page.getByText("It woke me up.")).toBeVisible();
  await page.getByRole("button", { name: "Finish and review" }).click();
  await page.getByRole("textbox", { name: "Observation", exact: true }).fill("Warm flushes");
  await page.getByRole("button", { name: "Confirm and save" }).click();
  await expect(page.getByRole("heading", { name: "Check-in saved" })).toBeVisible();
  await expect(page.getByText(/Warm flushes/)).toBeVisible();
});

test("extensions can add body attributes without a hydration warning", async ({ page }) => {
  const hydrationErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && /hydrat|server rendered HTML/i.test(message.text())) {
      hydrationErrors.push(message.text());
    }
  });
  await page.route("**/login", async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    const response = await route.fetch();
    const body = (await response.text()).replace(
      /<body(?=\s|>)/,
      '<body data-new-gr-c-s-check-loaded="14.1353.0" data-gr-ext-installed=""',
    );
    return route.fulfill({ response, body });
  });
  await page.goto("/login");
  await expect(page.locator("body")).toHaveAttribute("data-gr-ext-installed", "");
  await page.getByLabel("Email address").fill("patient@example.com");
  await page.getByLabel("Password").fill("browser-test-only");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/patient$/);
  expect(hydrationErrors).toEqual([]);
});

test("patient homepage runs a hands-free check-in and stops on a spoken finish and waits for review", async ({ page }) => {
  await page.addInitScript(() => {
    class Recorder {
      static isTypeSupported() { return true; }
      mimeType = "audio/webm";
      state = "inactive";
      ondataavailable?: (event: { data: Blob }) => void;
      onstop?: () => void;
      start() { this.state = "recording"; }
      stop() {
        this.state = "inactive";
        this.ondataavailable?.({ data: new Blob(["synthetic"], { type: "audio/webm" }) });
        this.onstop?.();
      }
    }
    class AudioContextStub {
      resume = async () => undefined;
      close = async () => undefined;
      createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
      createAnalyser() {
        let samples = 0;
        return {
          fftSize: 8,
          getFloatTimeDomainData(data: Float32Array) {
            data.fill(samples++ < 5 ? 0.15 : 0);
          },
        };
      }
    }
    class AudioStub {
      onended?: () => void;
      play() { setTimeout(() => this.onended?.(), 30); return Promise.resolve(); }
      pause() {}
    }
    Object.defineProperty(window, "MediaRecorder", { value: Recorder });
    Object.defineProperty(window, "AudioContext", { value: AudioContextStub });
    Object.defineProperty(window, "Audio", { value: AudioStub });
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => ({ getAudioTracks: () => [{}], getTracks: () => [{ stop() {} }] }),
    });
    Object.defineProperty(window.speechSynthesis, "speak", {
      value: (utterance: SpeechSynthesisUtterance) => setTimeout(() => utterance.dispatchEvent(new Event("end")), 20),
    });
  });
  let speechRequests = 0;
  const speech = ["Today I had hot flashes.", "Seven.", "It’s done."];
  let transcription = 0;
  let submitted = false;
  let turns = 0;
  const confirmedAt = "2026-12-06T19:30:00+00:00";
  await page.route("**/api/checkin/**", async (route) => {
    const endpoint = new URL(route.request().url()).pathname;
    if (endpoint.endsWith("/dashboard")) return route.fulfill({ json: {
      patterns: [], visit_entries: [], recent_checkins: submitted
        ? [{ id, confirmed_at: confirmedAt, private_count: 0, observations: [
          { label: "Warm flushes", kind: "symptom", severity: 7, presence: "present" },
        ] }] : [],
    } });
    if (endpoint.includes("/consents/")) return route.fulfill({ json: { granted: true } });
    if (endpoint.endsWith("/speech")) {
      speechRequests++;
      return route.fulfill({ contentType: "audio/wav", body: "synthetic" });
    }
    if (endpoint.endsWith("/transcriptions")) return route.fulfill({ json: { text: speech[transcription++] } });
    if (endpoint.endsWith("/turns")) {
      expect(route.request().postDataJSON().text).toBe(speech[turns]);
      const step = ["severity", "anything_else"][turns++];
      return route.fulfill({ json: { id, version: 1 + turns, turns: [intro, { ...intro, id: step, step }] } });
    }
    if (endpoint.endsWith("/finish")) return route.fulfill({ json: { id, version: 3, turns: [intro], observations: [observation] } });
    if (endpoint.endsWith("/confirm")) {
      submitted = true;
      expect(route.request().postDataJSON().observations[0].label).toBe("Warm flushes");
      return route.fulfill({ json: { observations: route.request().postDataJSON().observations, confirmed_at: confirmedAt } });
    }
    return route.fulfill({ json: { id, version: 1, turns: [intro], observations: [] } });
  });
  await page.goto("/login");
  await page.getByLabel("Email address").fill("patient@example.com");
  await page.getByLabel("Password").fill("browser-test-only");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/patient$/);
  await page.getByText("Set up voice", { exact: true }).click();
  await page.getByLabel(/Allow audio processing/).click();
  await expect(page.getByLabel(/Allow audio processing/)).toBeChecked();
  await page.getByLabel(/Allow AI processing/).click();
  await expect(page.getByLabel(/Allow AI processing/)).toBeChecked();
  expect(speechRequests).toBe(0);
  await page.getByRole("button", { name: "Start check-in" }).click();
  await expect(page.getByRole("heading", { name: "Review observations" })).toBeVisible();
  expect(submitted).toBe(false);
  await page.getByRole("textbox", { name: "Observation", exact: true }).fill("Warm flushes");
  await page.getByRole("button", { name: "Confirm and save" }).click();
  await expect(page.getByRole("heading", { name: "Check-in saved" })).toBeVisible();
  await expect(page.locator("#recent-checkins").getByRole("link", { name: "Warm flushes · 7/10" })).toBeVisible();
  await expect(page.locator("#recent-checkins time")).toHaveAttribute("datetime", confirmedAt);
  expect(turns).toBe(2);
  expect(transcription).toBe(3);
  expect(submitted).toBe(true);
  expect(speechRequests).toBe(3);
});
