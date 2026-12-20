import { expect, it } from "vitest";
import { articleLink, monthDays } from "../src/lib/reading";

it("starts weeks on Monday and handles leap days", () => {
	expect(monthDays("2028-02")).toHaveLength(30);
	expect(monthDays("2028-02").at(-1)).toBe("2028-02-29");
	expect(monthDays("2026-12")[0]).toBeNull();
});
it("keeps article links scoped and independent of level", () => {
	expect(articleLink("2026/12/20/bus/")).toBe("/kurzblatt/2026/12/20/bus/");
});
