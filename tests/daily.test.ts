import {
	cpSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { parse } from "yaml";
import { articleSchema, loadContent } from "../src/lib/content.ts";

it("preserves date-only source evidence locally without accepting it in the live queue", () => {
	const dir = mkdtempSync(join(tmpdir(), "daily-"));
	try {
		cpSync("tests/fixtures/demo", dir, { recursive: true });
		const file = join(dir, "news/2026/12/2026-12-20-ein-bus-fuer-den-markt.md");
		const raw = readFileSync(file, "utf8").replace(
			/publishedAt: .*/,
			"publishedAt: 2026-12-20",
		);
		writeFileSync(file, raw);
		expect(
			loadContent(dir, { preview: true })[0].articles[0].sources[0].publishedAt,
		).toBe("2026-12-20");
		expect(() => loadContent(dir)).toThrow(/publishedAt/);
		expect(articleSchema.safeParse(parse(raw.split("---")[1])).success).toBe(
			false,
		);
		writeFileSync(
			file,
			raw.replace("publishedAt: 2026-12-20", "publishedAt: 2026-02-31"),
		);
		expect(() => loadContent(dir, { preview: true })).toThrow(/publishedAt/);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

it("daily review never falls back to demo, accepts mixed modes or runs on CI", () => {
	const file = resolve("scripts/desk.ts");
	const dir = mkdtempSync(join(tmpdir(), "empty-daily-"));
	try {
		for (const args of [[], ["--demo"], ["--compare"]]) {
			expect(() =>
				execFileSync(process.execPath, [file, "--daily", ...args], {
					env: {},
					cwd: dir,
					timeout: 3000,
					stdio: "pipe",
				}),
			).toThrow(args.length ? /Nur eine Ausgabe/ : /Entwurf fehlt/);
		}
		expect(() =>
			execFileSync(process.execPath, [file, "--daily"], {
				env: { CI: "true" },
				cwd: dir,
				stdio: "pipe",
			}),
		).toThrow(/Nur lokal/);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});

import { reviewRoot } from "../src/lib/review.ts";

it("each preview reads its own private tree, inaccessible to CI and release", () => {
	expect(reviewRoot({})).toBeNull();
	expect(reviewRoot({ KURZBLATT_DAILY: "1" })).toBeNull();
	const env = { KURZBLATT_REVIEW: "1" };
	expect(reviewRoot(env)).toBe(".review");
	expect(reviewRoot({ ...env, KURZBLATT_DAILY: "1" })).toBe(".review/daily");
	expect(() => reviewRoot({ ...env, CI: "true" })).toThrow();
	expect(() => reviewRoot({ ...env, KURZBLATT_RELEASE: "1" })).toThrow();
});
it("limits V9 reading to a dated private edition", () => {
	const env = { KURZBLATT_REVIEW: "1", KURZBLATT_V9: "2026-12-22" };
	expect(reviewRoot(env)).toBe(".review/issues/2026-12-22/v9");
	expect(() => reviewRoot({ ...env, KURZBLATT_V9: "../" })).toThrow();
	expect(() => reviewRoot({ ...env, CI: "true" })).toThrow();
});
