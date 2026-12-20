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
import {
	countWords,
	levels,
	loadContent,
	slugify,
} from "../src/lib/content.ts";

it("builds stable complete and partial editions across years", () => {
	const [latest, older] = loadContent("tests/fixtures/demo");
	expect(latest.date).toBe("2026-12-20");
	expect(older.date).toBe("2025-12-31");
	expect(older.notice).toBeTruthy();
	expect(latest.articles).toHaveLength(5);
	expect(latest.articles[0].path).toBe("2026/12/20/ein-bus-fuer-den-markt/");
	for (const article of [...latest.articles, ...older.articles])
		levels.forEach((level, i) => {
			const v = article.levels[level];
			expect(v.terms).toHaveLength(5);
			expect(v.wordCount, article.id + level).toBeGreaterThanOrEqual(
				[40, 60, 80, 120][i],
			);
			expect(v.wordCount).toBeLessThanOrEqual([60, 80, 120, 150][i]);
			for (const t of v.terms)
				expect(v.text.slice(t.start, t.end)).toBe(t.surface);
		});
});
it("counts compounds and normalizes titles", () => {
	expect(countWords("E-Bikes kosten 2,50 Euro.")).toBe(4);
	expect(slugify(" Neue Züge für Köln! ")).toBe("neue-zuege-fuer-koeln");
});
it.each([
	["## B1", "## C1"],
	["## B1", ""],
	["2026-12-20", "2026-02-30"],
	["markt-ort", "unbekannt"],
	["occurrence: 1", "occurrence: 98"],
	["surface: Markt", "surface: Mark"],
	["surface: Samstag", "surface: Markt"],
	["factIds: [f1]", "factIds: [f2]"],
	["schemaVersion: 1", "schemaVersion: 2"],
	["## B2", "## B2\n<script>"],
	["## B1", "## B1\n## B1"],
	["aiGenerated: true", "aiGenerated: true\naiGenerated: true"],
])("rejects a malformed %s → %s", (from, to) => {
	const dir = mkdtempSync(join(tmpdir(), "kurzblatt-"));
	try {
		cpSync("tests/fixtures/demo", dir, { recursive: true });
		const file = join(dir, "news/2026/12/2026-12-20-ein-bus-fuer-den-markt.md");
		const raw = readFileSync(file, "utf8");
		expect(raw).toContain(from);
		writeFileSync(file, raw.replace(from, to));
		expect(() => loadContent(dir)).toThrow(/ein-bus-fuer-den-markt.md/);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
it("keeps an unapproved edition out of a public build", () => {
	const dir = mkdtempSync(join(tmpdir(), "kurzblatt-"));
	try {
		cpSync("tests/fixtures/demo", dir, { recursive: true });
		const file = join(dir, "editions/2026/12/2026-12-20.md");
		writeFileSync(
			file,
			readFileSync(file, "utf8").replace(
				/publishedAt: .+/,
				"publishedAt: null",
			),
		);
		expect(() => loadContent(dir)).toThrow(/publishedAt/);
		expect(loadContent(dir, { preview: true })[0].publishedAt).toBe("");
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
it("allows candidate material only in an explicit editorial preview", () => {
	const dir = mkdtempSync(join(tmpdir(), "kurzblatt-"));
	try {
		cpSync("tests/fixtures/demo", dir, { recursive: true });
		const source = join(dir, "sources/musterblatt.md");
		const raw = readFileSync(source, "utf8");
		writeFileSync(
			source,
			raw
				.replace("state: approved", "state: candidate")
				.replace("webPublication: true", "webPublication: false"),
		);
		expect(() => loadContent(dir)).toThrow(/sources/);
		expect(loadContent(dir, { preview: true })).toHaveLength(2);
		writeFileSync(source, raw.replace("state: approved", "state: suspended"));
		expect(() => loadContent(dir, { preview: true })).toThrow(/sources/);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
