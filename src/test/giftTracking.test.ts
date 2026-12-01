import { beforeEach, describe, expect, it } from "vitest";
import {
  clearGiftTracking,
  readGiftTracking,
  saveGiftTracking,
} from "@/lib/giftTracking";

describe("gift tracking storage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("saves and reads a reservation", () => {
    const saved = saveGiftTracking({
      code: "test-code",
      title: "Blender",
      amount: 150,
      at: "2026-01-01T00:00:00.000Z",
    });

    expect(saved.code).toBe("test-code");
    expect(readGiftTracking()).toEqual(saved);
  });

  it("returns null for missing or broken data", () => {
    expect(readGiftTracking()).toBeNull();
    localStorage.setItem("gift-tracking-v1", "not-json");
    expect(readGiftTracking()).toBeNull();
  });

  it("can be cleared", () => {
    saveGiftTracking({
      code: "test-code",
      title: "Blender",
      amount: 150,
      at: "2026-01-01T00:00:00.000Z",
    });

    clearGiftTracking();
    expect(readGiftTracking()).toBeNull();
  });
});
