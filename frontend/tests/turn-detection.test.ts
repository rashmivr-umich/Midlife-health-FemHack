import { expect, it } from "vitest";
import { BRIEF_RESPONSE_PAUSE_MS, RESPONSE_PAUSE_MS, turnDetector, voiceCommand } from "../app/patient/check-in/turn-detection";

it("ends a spoken turn after sustained speech followed by silence", () => {
  const detector = turnDetector();
  expect(detector.sample(0, 1200)).toBe(false);
  expect(detector.sample(0.1, 1250)).toBe(false);
  expect(detector.sample(0, 1300)).toBe(false);
  expect(detector.heardSpeech()).toBe(false);
  detector.sample(0.1, 1500);
  detector.sample(0.1, 1700);
  expect(detector.sample(0, 1700 + RESPONSE_PAUSE_MS - 1)).toBe(false);
  expect(detector.sample(0, 1700 + RESPONSE_PAUSE_MS)).toBe(true);
});

it("matches whole spoken commands and ignores mentions in ordinary speech", () => {
  expect(voiceCommand("I’m done.")).toBe("finish");
  expect(voiceCommand("Done.")).toBe("finish");
  expect(voiceCommand("That’s it.")).toBe("finish");
  expect(voiceCommand("Nothing else.")).toBe("finish");
  expect(voiceCommand("Confirm and save!")).toBe("confirm");
  expect(voiceCommand("I’m done with this medicine")).toBeNull();
  expect(voiceCommand("don't confirm and save")).toBeNull();
});

it("captures brief rating and confirmation words", () => {
  const detector = turnDetector(true);
  detector.sample(0.04, 0);
  detector.sample(0.04, 70);
  expect(detector.heardSpeech()).toBe(true);
  expect(detector.sample(0, 70 + BRIEF_RESPONSE_PAUSE_MS - 1)).toBe(false);
  expect(detector.sample(0, 70 + BRIEF_RESPONSE_PAUSE_MS)).toBe(true);
});
