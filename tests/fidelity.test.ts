import { expect, test } from "vitest";
import { comprehension } from "../scripts/news/comprehension.ts";
import { draftPrompt, problems, review } from "../scripts/news/editorial.ts";
import { quality } from "../scripts/news/quality.ts";
import { articleSchema, loadContent } from "../src/lib/content.ts";
import { fidelity } from "../src/lib/fidelity.ts";

const a = loadContent("tests/fixtures/demo")[0].articles[0];
test("three independent review dimensions must pass", () => {
	const ok = { source: true, language: true, teaching: true, issues: [] };
	expect(review(JSON.stringify(ok))).toBe(true);
	for (const key of ["source", "language", "teaching"])
		expect(review(JSON.stringify({ ...ok, [key]: false }))).toBe(false);
	expect(review(JSON.stringify({ ...ok, issues: ["Termin fehlt"] }))).toBe(
		false,
	);
	expect(
		review(
			JSON.stringify({
				facts: true,
				level: true,
				vocabulary: true,
				issues: [],
			}),
		),
	).toBe(false);
});
test("pass the core flag and scoped requirements only for selected evidence", () => {
	const story = comprehension[1];
	const extra = {
		...story.facts[0],
		core: false,
		id: "unused",
		statement: "nicht freigegeben",
	};
	const p = JSON.parse(
		draftPrompt({ ...story, facts: [...story.facts, extra] }),
	);
	expect(p.facts).toHaveLength(1);
	expect(p.facts[0].core).toBe(true);
	expect(p.facts[0].constraints.length).toBeGreaterThan(0);
	expect(JSON.stringify(p)).not.toContain("nicht freigegeben");
});
test("tie a specific offer to its time window in every sentence mentioning it", () => {
	const check = (s: string) =>
		fidelity(s, comprehension[1]).filter((x) => !x.startsWith("Datum "));
	expect(
		check(
			"Die Stadt verschenkt Tomatenpflanzen. Von 9 bis 11 Uhr gibt es Tomatenpflanzen.",
		).join(),
	).toContain("Tomatenpflanzen");
	expect(
		check(
			"Die Stadt verschenkt Pflanzen. Von 9 bis 11 Uhr gibt es Tomatenpflanzen.",
		),
	).toEqual([]);
	expect(check("Von 9 bis 11 Uhr gibt es Pflanzen.").length).toBeGreaterThan(0);
});
test("keep the survey population with the number and preserve caveats", () => {
	expect(
		fidelity(
			"35 Prozent der Kinder gehen zu Fuß. Alle wurden befragt.",
			comprehension[2],
		).length,
	).toBeGreaterThan(0);
	expect(
		fidelity("35 Prozent der befragten Kinder gehen zu Fuß.", comprehension[2]),
	).toEqual([]);
	expect(
		fidelity("Die Statistik nennt Gründe.", comprehension[3]).length,
	).toBeGreaterThan(0);
	expect(
		fidelity(
			"Die Zweigstelle am Bahnhof hatte mehr Bücher im Regal als die Zweigstelle im Süden. Für den Unterschied nennt die Statistik keine Gründe.",
			comprehension[3],
		),
	).toEqual([]);
	expect(
		fidelity("Die Anteile sind addierbar.", comprehension[4]).length,
	).toBeGreaterThan(0);
	expect(
		fidelity("Die Anteile lassen sich nicht addieren.", comprehension[4]),
	).toEqual([]);
});
test("reject omitted core references, ignore unused constraints and enforce literal phrases", () => {
	const extra = {
		...a.facts[0],
		id: "extra",
		core: false,
		constraints: [{ anyOf: ["keine Gründe"] }],
	};
	const story = { ...a, facts: [...a.facts, extra] };
	expect(fidelity(a.text, story)).toEqual([]);
	expect(fidelity(a.text, { ...story, factIds: [] }).length).toBeGreaterThan(0);
	const selected = { ...story, factIds: [...a.factIds, "extra"] };
	expect(problems(a.text, selected).join()).toContain("extra");
	expect(fidelity("keine Gründen", selected).length).toBeGreaterThan(0);
	const schema = articleSchema.shape.facts;
	expect(schema.safeParse(story.facts).success).toBe(true);
	expect(
		schema.safeParse([{ ...extra, core: true, constraints: [{ anyOf: [] }] }])
			.success,
	).toBe(false);
});
test("dates block an isolated event but recurring weekdays remain valid", () => {
	expect(fidelity("Am Samstag beginnt der Kurs.", a).join()).toContain("Datum");
	expect(fidelity("Jeden Samstag beginnt der Kurs.", a)).toEqual([]);
	expect(fidelity("Am Samstag, dem 5. Mai, beginnt der Kurs.", a)).toEqual([]);
});
test("style suggestions never block an accurate story", () => {
	const text = `${a.text} Wer fährt mit? Eine Billion sind 1.000 Milliarden.`;
	const q = quality(text, a);
	expect(q.source).toEqual([]);
	expect(q.language.join()).toContain("Frage");
	expect(q.teaching.join()).toContain("entspricht");
});

test("omitting or guessing an undated core event cannot clear the hold", () => {
	for (const s of [
		"Die Sternwarte ist geöffnet.",
		"Am Freitag, dem 25. Dezember, beginnt der Besuch.",
	]) {
		expect(fidelity(s, comprehension[0]).join()).toContain("Datum");
	}
});
test("an unrelated contrast cannot hide a missing contrast in the next paragraph", () => {
	const story = { ...a, facts: comprehension[3].facts, factIds: ["f1"] };
	const first = "Die Ausleihen lagen aber über dem Durchschnitt.\n\n";
	const last = "Die Statistik nennt keine Gründe.";
	expect(
		quality(
			`${first}Im Süden gab es mehr Ausleihen. ${last}`,
			story,
		).language.join(),
	).toContain("Gegensatz");
	expect(
		quality(
			`${first}Im Süden gab es aber mehr Ausleihen. ${last}`,
			story,
		).language.join(),
	).not.toContain("Gegensatz");
});

import {
	cpSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { desk } from "../scripts/desk/store.ts";

test("reviewers can save an incomplete draft, but cannot approve, export or build it", () => {
	const root = mkdtempSync(join(tmpdir(), "fidelity-"));
	try {
		cpSync("tests/fixtures/demo", root, { recursive: true });
		const path = join(
			root,
			"news/2026/12/2026-12-20-ein-bus-fuer-den-markt.md",
		);
		writeFileSync(
			path,
			readFileSync(path, "utf8").replace(
				"core: true",
				"core: true\n    constraints: [{anyOf: [Direktbus]}]",
			),
		);
		expect(() => loadContent(root)).toThrow(/Direktbus/);
		const article = loadContent(root, { preview: true })[0].articles.find((s) =>
			s.id.endsWith("ein-bus-fuer-den-markt"),
		);
		if (!article) throw Error();
		const db = desk(join(root, "review"), [article]);
		const item = db.list()[0];
		const change = {
			id: item.id,
			version: item.version,
			text: item.text,
			note: "Offen",
			status: "open",
		};
		const saved = db.save(change);
		expect(saved.quality.source.join()).toContain("Direktbus");
		expect(() =>
			db.save({ ...change, version: saved.version, status: "checked" }),
		).toThrow();
		expect(() => db.markdown(saved.id, saved.version)).toThrow();
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
test("topic vocabulary and scale explanations belong to teaching, not grammar", () => {
	const b = {
		...a,
		level: "B2" as const,
		terms: ["Jahr", "Monat", "Grund"].map((surface) => ({
			...a.terms[0],
			surface,
		})),
	};
	const q = quality("Es sind 3 Billionen Euro.", b);
	expect(q.teaching.join()).toMatch(/Lernwörter/);
	expect(q.teaching.join()).toMatch(/Größenordnung/);
	expect(q.language.join()).not.toMatch(/Lernwörter|Größenordnung/);
});
test("keep both branches in the comparison even with a contrast marker", () => {
	const text =
		"Die Zweigstelle am Bahnhof hatte mehr Bücher im Regal. Im Süden wurden aber mehr Bücher ausgeliehen. Die Statistik nennt keine Gründe.";
	expect(fidelity(text, comprehension[3]).join()).toContain(
		"Zweigstelle im Süden",
	);
	expect(
		fidelity(
			text.replace("im Regal.", "im Regal als die Zweigstelle im Süden."),
			comprehension[3],
		),
	).toEqual([]);
});
test("editing a date in copy cannot clear a source blocker", () => {
	const dir = mkdtempSync(join(tmpdir(), "source-"));
	try {
		const db = desk(dir, [
			{ ...a, facts: comprehension[0].facts, factIds: ["f1"] },
		]);
		const item = db.list()[0];
		const saved = db.save({
			id: item.id,
			version: item.version,
			text: "Am 8. Januar öffnet die Sternwarte.",
			note: "Datum prüfen",
			status: "open",
		});
		expect(saved.sourceBlockers.join()).toContain("Datum");
		expect(saved.note).toBe("Datum prüfen");
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
