import { expect, test } from "vitest";
import { draftPrompt, glossary } from "../scripts/news/editorial.ts";
import { parseDraft } from "../scripts/news/model.ts";
import { quality } from "../scripts/news/quality.ts";
import { articleSchema, loadContent } from "../src/lib/content.ts";
import { evidenceIssues, fidelity, wordIssues } from "../src/lib/fidelity.ts";

const a = loadContent("tests/fixtures/demo")[0].articles[0];
const fact = {
	...a.facts[0],
	core: true,
	certainty: "estimated" as const,
	statement: "Vorläufige Hochrechnung für 20 Hektar.",
	headlineAnyOf: ["fast gleich"],
	learningWords: ["Hektar"],
	officialNames: ["Amt für Wald"],
};
const b = {
	...a,
	facts: [fact],
	factIds: [fact.id],
	title: "Die Fläche bleibt fast gleich",
};
test("hold overstatements, lost methodology and altered official names", () => {
	expect(evidenceIssues({ ...b, title: "Viel mehr Fläche" }).join()).toContain(
		"Überschrift",
	);
	expect(fidelity("Das Waldamt meldet vorläufig 20 Hektar.", b).join()).toMatch(
		/Hochrechnung/,
	);
	expect(fidelity("Vorläufige Hochrechnung vom Amt Wald.", b).join()).toContain(
		"Amt für Wald",
	);
	const text = "Vorläufige Hochrechnung vom Amt für Wald für 20 Hektar.";
	expect(fidelity(text, b)).toEqual([]);
	expect(parseDraft(JSON.stringify({ text }), [fact])).toBe(text);
	expect(JSON.parse(draftPrompt(b)).facts[0].officialNames).toEqual(
		fact.officialNames,
	);
});
test("prioritize mandatory terms before truncating a model glossary", () => {
	expect(wordIssues(b, a.terms).join()).toContain("Hektar");
	const entries = ["Eins", "Zwei", "Drei", "Vier", "Fünf", "Hektar"].map(
		(surface) => ({
			surface,
			definition: "Erklärung",
			examples: ["Ein Satz.", "Noch ein Satz."],
		}),
	);
	expect(
		glossary(
			JSON.stringify({ entries }),
			entries.map((e) => e.surface).join(" "),
			["Hektar"],
		)?.[0].surface,
	).toBe("Hektar");
	expect(quality(a.text, a)).not.toHaveProperty("score");
});
test("page numbers are not Berlin release numbers", () => {
	const source = {
		...a.sources[0],
		url: "https://www.berlin.de/ba-test/pressemitteilung.123456.php",
		attribution: "Pressemitteilung Nr. 123456",
	};
	expect(evidenceIssues({ ...a, sources: [source] }).join()).toContain(
		"Seitenkennung",
	);
	expect(
		evidenceIssues({
			...a,
			sources: [{ ...source, attribution: "Pressemitteilung Nr. 541" }],
		}),
	).toEqual([]);
});
test("email instructions need a complete contact and scope", () => {
	const text = "Sie soll eine E-Mail schreiben.";
	expect(fidelity(text, a).join()).toContain("Kontakt");
	const contact = {
		recipient: "Amt",
		email: "amt@example.org",
		notice: "Nur Hinweise.",
	};
	expect(
		fidelity(text, { ...a, facts: a.facts.map((f) => ({ ...f, contact })) }),
	).toEqual([]);
	expect(
		articleSchema.shape.facts.safeParse([{ ...fact, contact }]).success,
	).toBe(true);
	expect(
		articleSchema.shape.facts.safeParse([
			{ ...fact, contact: { ...contact, notice: "" } },
		]).success,
	).toBe(false);
});
test("an isolated guest time does not establish a date", () => {
	const event = {
		...b,
		facts: [
			{
				...a.facts[0],
				constraints: [{ subject: "10 bis 12 Uhr", anyOf: ["5. Januar 2027"] }],
			},
		],
	};
	expect(
		fidelity(
			"Am 5. Januar 2027 ist das Fest. Gäste kommen von 10 bis 12 Uhr.",
			event,
		).length,
	).toBeGreaterThan(0);
	expect(
		fidelity("Am 5. Januar 2027 kommen Gäste von 10 bis 12 Uhr.", event),
	).toEqual([]);
});
