import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearCooldown,
  cooldownMessage,
  getCooldownRemaining,
  markCooldown,
} from "@/lib/cooldown";

describe("cooldown", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns zero when no cooldown exists", () => {
    expect(getCooldownRemaining("rsvp")).toBe(0);
  });

  it("marks, counts down and expires", () => {
    markCooldown("rsvp", 20000);
    expect(getCooldownRemaining("rsvp")).toBe(20000);

    vi.advanceTimersByTime(5000);
    expect(getCooldownRemaining("rsvp")).toBe(15000);

    vi.advanceTimersByTime(15001);
    expect(getCooldownRemaining("rsvp")).toBe(0);
  });

  it("keeps actions independent and can clear one", () => {
    markCooldown("rsvp-create", 20000);
    markCooldown("journey-comment", 15000);

    expect(getCooldownRemaining("rsvp-create")).toBe(20000);
    expect(getCooldownRemaining("journey-comment")).toBe(15000);

    clearCooldown("rsvp-create");
    expect(getCooldownRemaining("rsvp-create")).toBe(0);
    expect(getCooldownRemaining("journey-comment")).toBe(15000);
  });

  it("formats a friendly wait message", () => {
    expect(cooldownMessage(4200)).toContain("5 saat");
  });
});
