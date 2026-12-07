import { Activity, Brain, CalendarDays, HeartHandshake, Moon, Pill } from "lucide-react";

export const modules = {
  "mind-mood": { title: "Mind & Mood", description: "Mood, stress, focus and daily-life impact.", icon: Brain, kinds: ["mood"] },
  "cycle-hormones": { title: "Cycle & Hormones", description: "Recorded periods, cycle variability and hormone labs.", icon: CalendarDays, kinds: ["period", "lab"] },
  "sleep-energy": { title: "Sleep & Energy", description: "Sleep quality, night sweats, fatigue and energy.", icon: Moon, kinds: ["sleep"] },
  "physical-health": { title: "Physical Health", description: "Symptoms, severity and how they affect you.", icon: Activity, kinds: ["symptom"] },
  "treatments-labs": { title: "Treatments & Laboratory Results", description: "Treatment experiences, symptom timelines and test results.", icon: Pill, kinds: ["treatment", "lab"] },
  "support-quality": { title: "Support & Quality of Life", description: "Work, relationships, daily activities and support.", icon: HeartHandshake, kinds: ["quality_of_life"] },
} as const;
export type ModuleName = keyof typeof modules;
export type Kind = (typeof modules)[ModuleName]["kinds"][number];
export type DetailValue = string | number | boolean;
export type Entry = {
  id: string; kind: Kind; label: string; observed_on: string | null; source: string;
  source_ref?: string; created_at: string; updated_at?: string; private: boolean;
  version: number | null; details: Record<string, DetailValue>;
};

type Field = { key: string; label: string; type?: "number" | "date" | "boolean" | "select";
  options?: string[]; min?: number; max?: number; step?: string };
const text = (key: string, label: string): Field => ({ key, label });
const score = (key: string, label: string): Field => ({ key, label: `${label} (0–10)`, type: "number", min: 0, max: 10 });
const choice = (key: string, label: string, options: string[]): Field => ({ key, label, options, type: "select" });
const dates: Field[] = [{ key: "start_on", label: "Start date", type: "date" }, { key: "end_on", label: "End date", type: "date" }];
const flag = (key: string, label: string): Field => ({ key, label, type: "boolean" });

export const forms: Record<Kind, { name: string; fields: Field[] }> = {
  mood: { name: "Mind and mood", fields: [score("mood", "Mood"), score("anxiety", "Anxiety"), score("irritability", "Irritability"),
    score("stress", "Stress"), score("brain_fog", "Brain fog"), score("concentration", "Concentration"), text("impact", "Daily-life impact")] },
  period: { name: "Period entry", fields: [...dates, choice("flow", "Flow", ["light", "moderate", "heavy"]),
    flag("spotting", "Spotting"), flag("irregular", "Irregular cycle")] },
  sleep: { name: "Sleep and energy", fields: [{ key: "hours", label: "Sleep duration (hours)", type: "number", min: 0, max: 24, step: "0.1" },
    score("quality", "Sleep quality"), { key: "interruptions", label: "Interruptions", type: "number", min: 0, max: 100 },
    flag("insomnia", "Insomnia"), flag("night_sweats", "Night sweats"), score("fatigue", "Fatigue"), score("energy", "Energy"), text("impact", "Impact")] },
  symptom: { name: "Physical symptom", fields: [choice("domain", "Health area", ["general", "sexual", "urinary"]),
    flag("eligible_sexual_summary", "Allow a general sexual wellbeing summary to be selected in My Support Circle"),
    score("severity", "Severity"), text("frequency", "Frequency"), text("duration", "Duration"), text("impact", "Impact")] },
  treatment: { name: "Medication, HRT or other treatment", fields: [...dates, text("dosage", "Reported dosage"), text("route", "Route"),
    text("frequency", "Frequency"), text("side_effects", "Reported side effects"), text("experience", "Your experience")] },
  lab: { name: "Laboratory result", fields: [choice("category", "Lab category", ["hormonal", "thyroid", "nutritional", "metabolic", "other"]),
    { key: "value", label: "Result value", type: "number", step: "any" }, text("unit", "Unit (as reported)"),
    { key: "reference_low", label: "Reference minimum", type: "number", step: "any" },
    { key: "reference_high", label: "Reference maximum", type: "number", step: "any" },
    text("reference_text", "Reference range or notes from the lab"), text("lab_source", "Laboratory or report source")] },
  quality_of_life: { name: "Support and daily life", fields: [text("work", "Impact on work"), text("relationships", "Impact on relationships"),
    text("daily_activities", "Impact on daily activities"), text("support_needs", "Support needs"), score("perceived_support", "Perceived family support")] },
};

export async function dashboardAPI<T>(path = "", options?: RequestInit): Promise<T> {
  const response = await fetch(`/api/checkin/dashboard${path}`, {
    cache: "no-store", ...options, headers: { "Content-Type": "application/json", ...options?.headers },
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.error?.message || "The dashboard service is unavailable. Try again.");
  }
  return response.status === 204 ? undefined as T : await response.json();
}

export function patientDay() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}
