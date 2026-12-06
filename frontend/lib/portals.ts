import { Building2, HeartHandshake, HeartPulse, Stethoscope } from "lucide-react";
import { z } from "zod";

export const roleSchema = z.enum(["patient", "family", "clinician", "employer"]);
export type Role = z.infer<typeof roleSchema>;
export const roles = roleSchema.options;

export const portals = {
  patient: {
    name: "Patient", label: "Your health", icon: HeartPulse,
    summary: "A private place for your future check-ins and confirmed health history.",
    sections: ["Profile and preferences", "Check-ins", "Health history"],
  },
  family: {
    name: "Family", label: "Your support circle", icon: HeartHandshake,
    summary: "A space for family members and partners to help when invited.",
    sections: ["Invitations", "Support requests", "Shared preferences"],
  },
  clinician: {
    name: "Clinician", label: "Your clinic workspace", icon: Stethoscope,
    summary: "A workspace for reviewing health summaries shared by patients.",
    sections: ["Patient roster", "Confirmed history", "Reports"],
  },
  employer: {
    name: "Employer", label: "Your organization workspace", icon: Building2,
    summary: "A demonstration space for aggregate, synthetic program metrics.",
    sections: ["Program overview", "Synthetic cohorts", "Aggregate metrics"],
  },
} as const;
