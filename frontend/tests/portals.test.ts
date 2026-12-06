import { describe, expect, it } from "vitest";
import { portals, roles, roleSchema } from "../lib/portals";

describe("portal definitions", () => {
  it("defines the four approved roles and distinct portals", () => {
    expect(roles).toEqual(["patient", "family", "clinician", "employer"]);
    expect(roles.map((role) => portals[role].label)).toEqual([
      "Your health", "Your support circle", "Your clinic workspace", "Your organization workspace",
    ]);
    expect(roleSchema.safeParse("admin").success).toBe(false);
  });
});
