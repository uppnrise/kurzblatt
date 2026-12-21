import { expect, test } from "vitest";
import { draftPrompt, problems } from "../scripts/news/editorial.ts";
import { quality } from "../scripts/news/quality.ts";
import { loadContent } from "../src/lib/content.ts";

const a = loadContent("tests/fixtures/demo")[0].articles[0];
test("editorial rules preserve baselines, agency and level without leaking review notes", () => {
	const p = draftPrompt({ ...a, ...{ note: "privat" } });
	expect(JSON.parse(p).version).toBe(6);
	expect(p).toContain("Vergleichszeitraum");
	expect(p).toContain("Perfekt");
	expect(p).not.toContain("privat");
});
test("measurement counts decimal percentages, dates and sentence boundaries", () => {
	const text =
		"Am 4. Januar lag der Anteil bei 2,1 Prozent. Im Mai waren es 3 Prozent.";
	expect(quality(text, a).sentences).toBe(2);
	expect(quality(text, a).tips).toEqual([]);
	const dense = "Der Anteil stieg von 2,1 Prozent auf 3 Prozent.";
	expect(quality(dense, a).tips.join()).toContain("Prozentangaben");
	expect(quality(dense, { ...a, level: "B2" }).tips).toEqual([]);
});
test("advice distinguishes uncertainty and terminology from hard stops", () => {
	const tips = quality(
		"Eurostat nennt Gründe. Weitere mögliche Motive waren die Kosten. Firmen verlagern Aufgaben und Tätigkeiten.",
		{ ...a, level: "B2" },
	).tips.join();
	expect(tips).toContain("Eurostat");
	expect(tips).toContain("Tätigkeiten");
	expect(tips).toContain("Motive");
	expect(problems("Bei anderen Produkten war es anders.", a)).toContain(
		"Floskel",
	);
	expect(quality("Kurz.", a).score).toBeNull();
});
test("identify generic vocabulary at B2 and missing explicit estimates", () => {
	expect(
		quality("Die Kosten sind rund 3 Prozent höher.", {
			...a,
			level: "B2",
			facts: a.facts.map((f) => ({ ...f, certainty: "estimated" })),
			terms: ["Jahr", "Prozent", "Arbeit", "Grund", "Firmen"].map(
				(surface) => ({ ...a.terms[0], surface }),
			),
		}).tips.join(),
	).toMatch(/Schätzung.*Lernwörter/);
});

import { trial } from "../scripts/news/editorial.ts";

test("review receives vocabulary guidance for the generated terms, never the private notes", async () => {
	const story = loadContent("tests/fixtures/demo")[0].articles.find(
		(s) => s.level === "B2",
	);
	if (!story) throw Error();
	const text = story.text
		.replace("Für den Lauf", "Für den Lauf im Jahr")
		.replace("Die Teilnehmer", "Die Teilnehmer aus dem Ausland")
		.replace("Nach Angaben", "Die Arbeit beginnt. Nach Angaben");
	const entries = ["Jahr", "Arbeit", "Ausland", "Lauf", "Markt"].map(
		(surface) => ({
			surface,
			definition: "Test",
			examples: ["Ein Satz.", "Noch ein Satz."],
		}),
	);
	const requests: string[] = [];
	const result = await trial(story, "empty", async (prompt) => {
		const p = JSON.parse(prompt);
		requests.push(p.task);
		if (p.task === "draft") return JSON.stringify({ text });
		if (p.task === "words") return JSON.stringify({ entries });
		expect(p.hinweise.join()).toContain("Lernwörter");
		return JSON.stringify({
			facts: false,
			level: true,
			vocabulary: false,
			issues: ["Unbelegt"],
		});
	});
	expect(requests).toEqual(["draft", "words", "review"]);
	expect(result.status).toBe("held");
});

import { parseDraft } from "../scripts/news/model.ts";

test("keep German orders of magnitude distinct", () => {
	const facts = [{ statement: "4 Billionen Euro", certainty: "confirmed" }];
	const parse = (text: string) => parseDraft(JSON.stringify({ text }), facts);
	expect(parse("4 Billionen Euro")).toBeTruthy();
	expect(parse("4")).toBeNull();
	expect(
		parseDraft(JSON.stringify({ text: "1 Billion Euro" }), [
			{ statement: "1 Milliarde Euro", certainty: "confirmed" },
		]),
	).toBeNull();
	expect(
		parseDraft(JSON.stringify({ text: "4 Billionen Euro" }), [
			{ statement: "4", certainty: "confirmed" },
		]),
	).toBeNull();
});
test("explain scale and point changes in the article even with glossary support", () => {
	const b = { ...a, level: "B1" as const };
	const tips = quality(
		"Der Anteil stieg um 3 Prozentpunkte. Der Wert beträgt 2 Billionen Euro.",
		b,
	).tips.join();
	expect(tips).toContain("Prozentpunkte");
	expect(tips).toContain("Billion");
	expect(
		quality(
			"Prozentpunkte messen den Abstand zwischen zwei Prozentwerten. Eine Billion sind tausend Milliarden.",
			b,
		).tips,
	).toEqual([]);
});
test("avoid implicit conditions for early learners", () => {
	expect(quality("Wer möchte, kann mitmachen.", a).tips.join()).toContain(
		"Hauptsatz",
	);
	expect(
		quality("Vergleicht man die Preise, fällt etwas auf.", {
			...a,
			level: "B1",
		}).tips.join(),
	).toContain("direkt");
	expect(quality("Alle können mitmachen.", a).tips).toEqual([]);
});
