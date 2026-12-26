import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, test } from "vitest";
import {
	type Plan,
	parsePlan,
	promoteArticle,
	type Sense,
	writeFiles,
} from "../scripts/news/promote.ts";
import { loadContent } from "../src/lib/content.ts";

const notice =
	"Das Freibad Lindenau schließt am 14. September 2026 für die Saison. Danach ist die Kasse nur samstags von 10 bis 12 Uhr geöffnet.";
const text =
	`Das Freibad schließt am 14. September 2026.\n\nDie Saison ist dann zu Ende. Die Kasse ist nur samstags von 10 bis 12 Uhr geöffnet. ${"Wort ".repeat(40)}`.trim();
const term = (surface: string, definition: string) => ({
	surface,
	definition,
	examples: [`Das ist ${surface}.`, `Wir sprechen über ${surface}.`],
});
const terms = [
	term("Freibad", "Ein Schwimmbad im Freien."),
	term("Saison", "Die Zeit im Jahr, in der etwas geöffnet ist."),
	term("Kasse", "Hier bezahlt man den Eintritt."),
	term("samstags", "An jedem Samstag."),
	term("geöffnet", "Man kann hineingehen."),
];
const noun = (
	lemma: string,
	article: string,
	gender: string,
	plural: string,
) => ({
	lemma,
	partOfSpeech: "noun" as const,
	forms: { article, gender, plural },
});
const senses: Record<string, Sense> = {
	Freibad: noun("Freibad", "das", "neutrum", "Freibäder"),
	Saison: noun("Saison", "die", "feminin", "Saisons"),
	Kasse: noun("Kasse", "die", "feminin", "Kassen"),
	samstags: {
		lemma: "samstags",
		partOfSpeech: "adjective" as const,
		forms: { base: "samstags", note: "Nur ohne Endung verwenden." },
	},
	geöffnet: {
		lemma: "geöffnet",
		partOfSpeech: "adjective" as const,
		forms: { base: "geöffnet", note: "Zustand: nicht geschlossen." },
	},
};
const plan = (): Plan => ({
	date: "2026-12-26",
	generatedAt: "2026-12-26T09:00:00Z",
	slug: "freibad-schliesst",
	category: "alltag" as const,
	eventKey: "freibad-lindenau",
	source: {
		sourceId: "gemeinde-lindenau",
		url: "https://gemeinde-lindenau.invalid/bekanntmachung",
		publishedAt: "2026-12-25",
		accessedAt: "2026-12-26T08:00:00Z",
		attribution: "Gemeinde Lindenau (erfundene Quelle)",
		licenseUrl: "https://gemeinde-lindenau.invalid/lizenz",
		changes: "Vereinfachter Text",
	},
	senses: structuredClone(senses),
});
const input = () => ({
	level: "A2" as const,
	title: "Freibad schließt am 14. September",
	text,
	notice,
	heading: "A2 Freibad",
	terms,
});
function tree(withSource = true) {
	const root = mkdtempSync(join(tmpdir(), "promote-"));
	if (withSource) {
		mkdirSync(join(root, "sources"), { recursive: true });
		writeFileSync(
			join(root, "sources/gemeinde-lindenau.md"),
			`---
schemaVersion: 1
sourceId: gemeinde-lindenau
publisher: Gemeinde Lindenau (erfunden)
scope: Fiktive Bekanntmachungen
allowedHosts: [gemeinde-lindenau.invalid]
termsUrl: https://gemeinde-lindenau.invalid/lizenz
license: Fiktive Testfreigabe
attributionTemplate: Gemeinde Lindenau (erfunden)
exclusions: []
checkedAt: 2026-12-01
reviewBy: 2027-12-01
state: candidate
permissions:
  retrieval: true
  aiProcessing: true
  adaptation: true
  gitStorage: true
  webPublication: true
---

Nur für den Test.
`,
		);
	}
	return root;
}
const write = (root: string, files: { path: string; content: string }[]) =>
	writeFiles(root, files);

test("a promoted draft loads with the real loader and keeps its terms", () => {
	const root = tree();
	const r = promoteArticle(root, input(), plan());
	expect(r.issues).toEqual([]);
	write(root, r.files);
	const [edition] = loadContent(root, { preview: true });
	const a = edition.articles[0];
	expect(a.level).toBe("A2");
	expect(a.terms.map((t) => t.surface)).toEqual(terms.map((t) => t.surface));
	expect(a.terms[0].definition).toBe("Ein Schwimmbad im Freien.");
	expect(a.aiGenerated).toBe(true);
	expect(a.facts[0].statement).toBe(notice);
});
test("a missing form names the learning word and writes nothing", () => {
	const root = tree();
	const p = plan();
	// biome-ignore lint/suspicious/noExplicitAny: test input
	(p.senses.Saison.forms as any).plural = "";
	const r = promoteArticle(root, input(), p);
	expect(r.issues.join()).toContain("Saison");
	expect(r.files).toEqual([]);
});
test("a learning word without a plan entry is reported", () => {
	const root = tree();
	const { Kasse: _, ...rest } = senses;
	const r = promoteArticle(root, input(), { ...plan(), senses: rest });
	expect(r.issues.join()).toContain("Kasse");
});
test("an unknown source record is reported", () => {
	const r = promoteArticle(tree(false), input(), plan());
	expect(r.issues.join()).toContain("gemeinde-lindenau");
});
test("an existing sense with this level is reused and not rewritten", () => {
	const root = tree();
	write(root, promoteArticle(root, input(), plan()).files);
	const second = promoteArticle(
		root,
		{ ...input() },
		{ ...plan(), slug: "zweiter" },
	);
	expect(second.files.some((f) => f.path.startsWith("vocabulary/"))).toBe(
		false,
	);
	expect(second.files.some((f) => f.path.startsWith("news/"))).toBe(true);
});
test("an existing sense without this level gets the section in order", () => {
	const root = tree();
	write(root, promoteArticle(root, input(), plan()).files);
	const b1 = { ...input(), level: "B1" as const };
	const r = promoteArticle(root, b1, { ...plan(), slug: "b1-text" });
	const file = r.files.find((f) => f.path === "vocabulary/f/freibad.md");
	expect(file?.content).toMatch(/## A2[\s\S]*## B1/);
	write(root, r.files);
	const content = readFileSync(join(root, "vocabulary/f/freibad.md"), "utf8");
	expect(content.match(/^## /gm)).toHaveLength(2);
});
test("umlauts in a lemma become ae, oe, ue and ss in the sense id", () => {
	const root = tree();
	const p = plan();
	const r = promoteArticle(root, input(), {
		...p,
		senses: {
			...p.senses,
			Freibad: noun("Brücke", "die", "feminin", "Brücken"),
		},
	});
	expect(r.files.map((f) => f.path)).toContain("vocabulary/b/bruecke.md");
});
test("the edition file lists the article and loads as a partial edition", () => {
	const root = tree();
	const r = promoteArticle(root, input(), plan());
	write(root, r.files);
	const [edition] = loadContent(root, { preview: true });
	expect(edition.status).toBe("partial");
	expect(edition.publishedAt).toBeFalsy();
	expect(
		dirname(r.files.find((f) => f.path.startsWith("editions/"))?.path ?? ""),
	).toBe("editions/2026/12");
});
test("a learning word that is not in the text is reported", () => {
	const root = tree();
	const i = input();
	i.terms = [
		...i.terms.slice(0, 4),
		term("Hallenbad", "Ein Schwimmbad im Haus."),
	];
	const p = plan();
	p.senses = {
		...p.senses,
		Hallenbad: noun("Hallenbad", "das", "neutrum", "Hallenbäder"),
	};
	expect(promoteArticle(root, i, p).issues.join()).toContain("Hallenbad");
});
test("overlapping marks are reported", () => {
	const root = tree();
	const i = input();
	i.terms = [
		...i.terms.slice(0, 3),
		term("Die Kasse ist nur", "Ein Satzteil."),
		term("nur samstags", "Ein Satzteil."),
	];
	const phrase = (w: string) => ({
		lemma: w,
		partOfSpeech: "phrase" as const,
		forms: { phrase: w, usage: "Im Satz." },
	});
	const p = plan();
	p.senses = {
		...p.senses,
		"Die Kasse ist nur": phrase("Die Kasse ist nur"),
		"nur samstags": phrase("nur samstags"),
	};
	expect(promoteArticle(root, i, p).issues.join()).toContain("überlappen");
});
test("a second article of the day joins the edition and five make it complete", () => {
	const root = tree();
	for (const [n, slug] of ["a", "b", "c", "d", "e"].entries()) {
		const r = promoteArticle(root, input(), {
			...plan(),
			slug: `text-${slug}`,
		});
		expect(r.issues).toEqual([]);
		write(root, r.files);
		const ed = readFileSync(
			join(root, "editions/2026/12/2026-12-26.md"),
			"utf8",
		);
		expect(ed.match(/2026-12-26-text-/g)).toHaveLength(n + 1);
		expect(ed.includes("status: complete")).toBe(n === 4);
	}
});
test("files are written only inside the tree", () => {
	const root = tree();
	for (const path of ["../x.md", "/tmp/x.md", "a/../../x.md"])
		expect(() => writeFiles(root, [{ path, content: "x" }])).toThrow("Pfad");
});
test("an unknown category is reported before anything is written", () => {
	const p = { ...plan(), category: "kochen" as never };
	const r = promoteArticle(tree(), input(), p);
	expect(r.issues.join()).toContain("Kategorie");
	expect(r.files).toEqual([]);
});
test("two surfaces of one sense write the dictionary entry once", () => {
	const p = plan();
	p.senses.samstags = structuredClone(p.senses.Kasse);
	const r = promoteArticle(tree(), input(), p);
	expect(
		r.files.filter((f) => f.path === "vocabulary/k/kasse.md"),
	).toHaveLength(1);
});
test("a plan file is parsed strictly and names the faulty field", () => {
	const good = JSON.parse(JSON.stringify(plan()));
	expect(parsePlan(good).slug).toBe("freibad-schliesst");
	expect(() => parsePlan({ ...good, extra: 1 })).toThrow("extra");
	expect(() => parsePlan({ ...good, slug: "Groß Schreibung" })).toThrow("slug");
	expect(() => parsePlan({ ...good, date: "26.12.2026" })).toThrow("date");
	const bad = JSON.parse(JSON.stringify(good));
	bad.source.url = "http://gemeinde.invalid/x";
	expect(() => parsePlan(bad)).toThrow("source.url");
});
