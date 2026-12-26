import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { openBudget } from "../scripts/news/budget.ts";

const day = "2026-12-26";
const now = new Date("2026-12-26T12:00:00Z");
const dir = () => mkdtempSync(join(tmpdir(), "budget-"));
const rows = (d: string) =>
	readFileSync(join(d, `${day}.jsonl`), "utf8")
		.trim()
		.split("\n")
		.map((l) => JSON.parse(l));

test("a call is reserved first and settled with the real cost", () => {
	const d = dir();
	const b = openBudget({ dir: d, day, remaining: "10000", now: () => now });
	b.reserve("n1", "facts");
	b.settle("n1", "facts", 90);
	b.close();
	const r = rows(d);
	expect(r.map((x) => x.delta)).toEqual([500, -410]);
	expect(r[1].neurons).toBe(90);
	expect(b.used()).toBe(90);
});
test("the ceiling is 80 percent of the figure and spent Neurons count", () => {
	const d = dir();
	const b = openBudget({ dir: d, day, remaining: "1000", now: () => now });
	// ceiling 800: first reserve fits, spend 400, 400+500 > 800 must refuse
	b.reserve("a", "facts");
	b.settle("a", "facts", 400);
	expect(() => b.reserve("a", "draft")).toThrow("Budget erschöpft");
	b.close();
});
test("a figure below the reserve refuses to start", () => {
	expect(() =>
		openBudget({ dir: dir(), day, remaining: "600", now: () => now }),
	).toThrow("Budget erschöpft");
});
test("an unknown or out-of-range figure refuses to start", () => {
	for (const remaining of ["", "abc", "0", "10001", "-5"])
		expect(() =>
			openBudget({ dir: dir(), day, remaining, now: () => now }),
		).toThrow();
});
test("a call after the UTC day changed is refused", () => {
	const d = dir();
	let clock = now;
	const b = openBudget({ dir: d, day, remaining: "10000", now: () => clock });
	clock = new Date("2026-12-27T00:00:01Z");
	expect(() => b.reserve("a", "facts")).toThrow("UTC-Tageswechsel");
	b.close();
});
test("a second run on the same day is refused while the first holds the lock", () => {
	const d = dir();
	const first = openBudget({ dir: d, day, remaining: "10000", now: () => now });
	expect(() =>
		openBudget({ dir: d, day, remaining: "10000", now: () => now }),
	).toThrow();
	first.close();
	expect(existsSync(join(d, `${day}.jsonl.lock`))).toBe(false);
	openBudget({ dir: d, day, remaining: "10000", now: () => now }).close();
});
test("an earlier run of the day lowers what is left", () => {
	const d = dir();
	const a = openBudget({ dir: d, day, remaining: "10000", now: () => now });
	a.reserve("a", "facts");
	a.settle("a", "facts", 7600);
	a.close();
	// ceiling 8000, 7600 spent: less than one reserve is left
	expect(() =>
		openBudget({ dir: d, day, remaining: "10000", now: () => now }),
	).toThrow("Budget erschöpft");
});
test("the first figure of the day stays the starting balance", () => {
	const d = dir();
	const a = openBudget({ dir: d, day, remaining: "10000", now: () => now });
	a.reserve("a", "facts");
	a.settle("a", "facts", 1000);
	a.close();
	// the new figure is lower than the old one: the lower ceiling wins, but the
	// 1000 already spent are measured against the original start, not the new one
	const b = openBudget({ dir: d, day, remaining: "2000", now: () => now });
	expect(b.max()).toBe(1600);
	b.close();
});
