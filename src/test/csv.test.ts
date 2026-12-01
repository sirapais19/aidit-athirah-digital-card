import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/csv";

describe("toCsv", () => {
  it("returns an empty string for no rows", () => {
    expect(toCsv([])).toBe("");
  });

  it("escapes commas, quotes and new lines", () => {
    const csv = toCsv([
      { name: "Ali", note: 'cinta, "kekal"' },
      { name: "Abu", note: "line\nbreak" },
    ]);

    expect(csv).toBe(
      'name,note\r\nAli,"cinta, ""kekal"""\r\nAbu,"line\nbreak"',
    );
  });

  it("includes every column found in any row", () => {
    const csv = toCsv([{ a: 1 }, { b: 2 }]);
    expect(csv.split("\r\n")[0]).toBe("a,b");
  });
});
