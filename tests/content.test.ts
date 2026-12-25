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
import { countWords, loadContent, slugify } from "../src/lib/content.ts";

it("builds stable complete and partial editions across years", () => {
	const [latest, older] = loadContent("tests/fixtures/demo");
	expect(latest.date).toBe("2026-12-20");
	expect(older.date).toBe("2025-12-31");
	expect(older.notice).toBeTruthy();
	expect(latest.articles).toHaveLength(5);
	expect(latest.articles[0].path).toBe("2026/12/20/ein-bus-fuer-den-markt/");
	expect(latest.articles.map((a) => a.level)).toEqual([
		"A2",
		"A2",
		"B1",
		"B1",
		"B2",
	]);
	for (const v of [...latest.articles, ...older.articles]) {
		const [min, max] = { A2: [60, 80], B1: [80, 120], B2: [120, 150] }[v.level];
		expect(v.terms).toHaveLength(5);
		expect(v.wordCount).toBeGreaterThanOrEqual(min);
		expect(v.wordCount).toBeLessThanOrEqual(max);
		for (const t of v.terms)
			expect(v.text.slice(t.start, t.end)).toBe(t.surface);
	}
});
it("rejects a wrong mix even when every story is individually valid", () => {
	const dir = mkdtempSync(join(tmpdir(), "kurzblatt-"));
	try {
		cpSync("tests/fixtures/demo", dir, { recursive: true });
		const source = join(
			dir,
			"news/2026/12/2026-12-20-ein-bus-fuer-den-markt.md",
		);
		const id = "2026-12-20-sport-am-markt";
		const other = join(dir, "news/2026/12/" + id + ".md");
		writeFileSync(
			other,
			readFileSync(source, "utf8").replaceAll(
				"ein-bus-fuer-den-markt",
				"sport-am-markt",
			),
		);
		expect(() => loadContent(dir)).toThrow(/Sprachniveau/);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
it("counts compounds and normalizes titles", () => {
	expect(countWords("E-Bikes kosten 2,50 Euro.")).toBe(4);
	expect(slugify(" Neue Züge für Köln! ")).toBe("neue-zuege-fuer-koeln");
});
it.each([
	["## A2", "## C1"],
	["## A2", ""],
	["2026-12-20", "2026-02-30"],
	["markt-ort", "unbekannt"],
	["occurrence: 1", "occurrence: 98"],
	["surface: Markt", "surface: Mark"],
	["surface: Samstag", "surface: Markt"],
	["factIds: [f1]", "factIds: [f2]"],
	["schemaVersion: 1", "schemaVersion: 2"],
	["## A2", "## A2\n<script>"],
	["## A2", "## A2\n## B1"],
	["level: A2", "level: A1"],
	["level: A2", "level: B1"],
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
it("keeps a future half-year result in preview only, even in a published edition", () => {
	const dir = mkdtempSync(join(tmpdir(), "kurzblatt-"));
	try {
		cpSync("tests/fixtures/demo", dir, { recursive: true });
		const source = join(
			dir,
			"news/2026/12/2026-12-20-ein-bus-fuer-den-markt.md",
		);
		const result =
			"Die Werkstatt in Moorwinkel hat im ersten Halbjahr 2027 insgesamt 600 Reparaturen abgeschlossen.";
		writeFileSync(
			source,
			readFileSync(source, "utf8").replace(
				"statement: ",
				"statement: " + result + " ",
			),
		);
		expect(
			loadContent(dir, { preview: true })[0].articles[0].facts[0].statement,
		).toContain(result);
		expect(() => loadContent(dir)).toThrow(
			/Zeitraum prüfen.*erste Halbjahr 2027/,
		);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
it("passes an optional sense label from the dictionary to the reader", () => {
	const dir = mkdtempSync(join(tmpdir(), "kurzblatt-"));
	try {
		cpSync("tests/fixtures/demo", dir, { recursive: true });
		const file = join(dir, "vocabulary/m/markt-ort.md");
		writeFileSync(
			file,
			readFileSync(file, "utf8").replace("lemma:", "senseLabel: Ort\nlemma:"),
		);
		expect(
			loadContent(dir)[0].articles[0].terms.find(
				(t) => t.senseId === "markt-ort",
			)?.senseLabel,
		).toBe("Ort");
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
it("rejects dictionary examples that start with a comma", () => {
	const dir = mkdtempSync(join(tmpdir(), "kurzblatt-"));
	try {
		cpSync("tests/fixtures/demo", dir, { recursive: true });
		const file = join(dir, "vocabulary/m/markt-ort.md");
		writeFileSync(
			file,
			readFileSync(file, "utf8").replace(
				"- Am Samstag kaufe",
				"- ,Am Samstag kaufe",
			),
		);
		expect(() => loadContent(dir)).toThrow(/Beispiel 1 · Komma am Satzanfang/);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
it("rejects dictionary definitions and examples without closing punctuation", () => {
	const dir = mkdtempSync(join(tmpdir(), "kurzblatt-"));
	try {
		cpSync("tests/fixtures/demo", dir, { recursive: true });
		const file = join(dir, "vocabulary/m/markt-ort.md");
		const source = readFileSync(file, "utf8");
		writeFileSync(
			file,
			source.replace("kleinen Ständen Waren an.", "kleinen Ständen Waren an"),
		);
		expect(() => loadContent(dir)).toThrow(/Erklärung · Satzzeichen am Ende/);
		writeFileSync(file, source.replace("vor dem Markt.", "vor dem Markt"));
		expect(() => loadContent(dir)).toThrow(/Beispiel 2 · Satzzeichen am Ende/);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
