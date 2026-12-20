import { expect, it } from "vitest";
import { articleLink, monthDays, preferredLevel } from "../src/lib/reading";

it("starts weeks on Monday and handles leap days", () => {
	expect(monthDays("2028-02")).toHaveLength(30);
	expect(monthDays("2028-02").at(-1)).toBe("2028-02-29");
	expect(monthDays("2026-12")[0]).toBeNull();
});
it("keeps links scoped and ignores invalid level overrides", () => {
	expect(articleLink("2026/12/20/bus/", "A1")).toBe(
		"/kurzblatt/2026/12/20/bus/?stufe=A1",
	);
	expect(preferredLevel("C2", "B2")).toBe("B2");
	expect(preferredLevel("B1", "A2")).toBe("B1");
	expect(preferredLevel(null, null)).toBe("A2");
});
it("ignores malformed preference data without coercion", () => {
	expect(preferredLevel(null, { toString: null })).toBe("A2");
});
