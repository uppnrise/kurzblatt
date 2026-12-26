import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { desk } from "../scripts/desk/store.ts";
import type { StagedResult } from "../scripts/news/staged.ts";
import { deskArticle } from "../scripts/news/staged-articles.ts";

const notice =
	"Das Freibad Lindenau schließt am 14. September 2026 für die Saison. Danach ist die Kasse nur samstags von 10 bis 12 Uhr geöffnet.";
const result: StagedResult = {
	level: "A2",
	title: "Freibad schließt am 14. September",
	text: "Das Freibad schließt am 14. September 2026.",
	terms: ["Freibad", "Kasse", "Saison", "geöffnet", "schließt"].map(
		(surface) => ({
			surface,
			definition: "Eine kurze Erklärung.",
			examples: ["Erstes Beispiel.", "Zweites Beispiel."],
		}),
	),
	facts: [],
	claims: null,
	claimIssues: ["Satz ohne Beleg: „Das wissen wir später.“"],
	status: "needs human",
	open: ["draft · 9 Wörter, benötigt werden 60 bis 80"],
};
const article = () =>
	deskArticle(result, {
		id: "n1",
		notice,
		heading: "A2 Freibad",
		date: "2026-12-26",
	});

test("the draft becomes an article with the notice as its only evidence", () => {
	const a = article();
	expect(a.id).toBe("g-n1");
	expect(a.level).toBe("A2");
	expect(a.facts).toHaveLength(1);
	expect(a.facts[0].statement).toBe(notice);
	expect(a.facts[0].locator).toContain("A2 Freibad");
	expect(a.factIds).toEqual(["f1"]);
	expect(a.terms[0]).toMatchObject({ surface: "Freibad", occurrence: 1 });
});
test("the desk accepts it and reports the word count and open points", () => {
	const db = desk(join(mkdtempSync(join(tmpdir(), "desk-")), "d"), [article()]);
	const [item] = db.list();
	expect(item.count).toBe(7);
	expect(item.warnings.join()).toContain("Wörter");
});
test("the desk hands the claim check to the page", () => {
	const db = desk(join(mkdtempSync(join(tmpdir(), "desk-")), "d"), [article()]);
	expect(
		(db.list()[0] as unknown as { generator: { claimIssues: string[] } })
			.generator.claimIssues,
	).toEqual(result.claimIssues);
});
test("generator open points and claim issues travel with the article", () => {
	const a = article();
	expect(a.generator.open).toEqual(result.open);
	expect(a.generator.claimIssues).toEqual(result.claimIssues);
});
test("a generator draft cannot be exported as Markdown, even when checked", () => {
	const dir = join(mkdtempSync(join(tmpdir(), "desk-")), "d");
	const clean = deskArticle(
		{
			...result,
			text: Array(70).fill("Wort").join(" "),
			open: [],
			claimIssues: [],
		},
		{ id: "n2", notice, heading: "A2 Freibad", date: "2026-12-26" },
	);
	const db = desk(dir, [clean]);
	const item = db.list()[0];
	// the export path must refuse before it looks at status or warnings
	expect(() => db.markdown(item.id, item.version)).toThrow("Generator");
});
