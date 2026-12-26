import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import {
	OUTPUT_TOKENS,
	openBudget,
	PROMPT_BYTES,
	RESERVE,
	worstCase,
} from "../scripts/news/budget.ts";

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
	expect(r.map((x) => x.delta)).toEqual([450, -360]);
	expect(r[1].neurons).toBe(90);
	expect(b.used()).toBe(90);
});
test("the ceiling is 80 percent of the figure and spent Neurons count", () => {
	const d = dir();
	const b = openBudget({ dir: d, day, remaining: "1000", now: () => now });
	// ceiling 800: first reserve fits, spend 400, 400+450 > 800 must refuse
	b.reserve("a", "facts");
	b.settle("a", "facts", 400);
	expect(() => b.reserve("a", "draft")).toThrow("Budget erschöpft");
	b.close();
});
test("a figure below the reserve refuses to start", () => {
	expect(() =>
		openBudget({ dir: dir(), day, remaining: "500", now: () => now }),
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
	const a = openBudget({
		dir: d,
		day,
		remaining: "10000",
		now: () => now,
		reserve: 7600,
	});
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
	const a = openBudget({
		dir: d,
		day,
		remaining: "10000",
		now: () => now,
		reserve: 1000,
	});
	a.reserve("a", "facts");
	a.settle("a", "facts", 1000);
	a.close();
	// the new figure is lower than the old one: the lower ceiling wins, but the
	// 1000 already spent are measured against the original start, not the new one
	const b = openBudget({ dir: d, day, remaining: "2000", now: () => now });
	expect(b.max()).toBe(1600);
	b.close();
});

test("the reservation covers the worst case of the documented limits", () => {
	expect(RESERVE).toBeGreaterThanOrEqual(
		worstCase(PROMPT_BYTES, OUTPUT_TOKENS),
	);
	expect(worstCase(6500, 900)).toBeLessThanOrEqual(450);
});
test("a cost above the reservation is booked, then stops the run and keeps the lock", () => {
	const d = dir();
	const b = openBudget({ dir: d, day, remaining: "10000", now: () => now });
	b.reserve("a", "facts");
	expect(() => b.settle("a", "facts", 600)).toThrow("Verbrauch");
	expect(rows(d).at(-1).neurons).toBe(600);
	expect(b.used()).toBe(600);
	b.close();
	expect(existsSync(join(d, `${day}.jsonl.lock`))).toBe(true);
});
test("unknown usage is booked at the reservation and stops the run", () => {
	const d = dir();
	const b = openBudget({ dir: d, day, remaining: "10000", now: () => now });
	b.reserve("a", "facts");
	expect(() => b.settle("a", "facts", undefined)).toThrow("Verbrauch");
	expect(b.used()).toBe(RESERVE);
	for (const bad of [Number.NaN, -1, Number.POSITIVE_INFINITY]) {
		const c = dir();
		const x = openBudget({ dir: c, day, remaining: "10000", now: () => now });
		x.reserve("a", "facts");
		expect(() => x.settle("a", "facts", bad)).toThrow("Verbrauch");
	}
});
test("closing with an unsettled reservation keeps the lock, closing after settling removes it", () => {
	const d = dir();
	const b = openBudget({ dir: d, day, remaining: "10000", now: () => now });
	b.reserve("a", "facts");
	b.close();
	expect(existsSync(join(d, `${day}.jsonl.lock`))).toBe(true);
	const e = dir();
	const c = openBudget({ dir: e, day, remaining: "10000", now: () => now });
	c.reserve("a", "facts");
	c.settle("a", "facts", 90);
	c.close();
	expect(existsSync(join(e, `${day}.jsonl.lock`))).toBe(false);
});
test("a ledger row without a finite delta is refused", () => {
	const d = dir();
	writeFileSync(
		join(d, `${day}.jsonl`),
		`${JSON.stringify({ remaining: "10000", id: "x" })}\n`,
	);
	expect(() =>
		openBudget({ dir: d, day, remaining: "10000", now: () => now }),
	).toThrow();
});
