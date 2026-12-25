import { expect, test } from "vitest";
import { draftPrompt, problems } from "../scripts/news/editorial.ts";
import { quality } from "../scripts/news/quality.ts";
import { loadContent } from "../src/lib/content.ts";

const a = loadContent("tests/fixtures/demo")[0].articles[0];
// These tests probe style rules with short invented sentences. Coverage
// hints compare a draft with the evidence, so they are left out here.
const styleTips = (...args: Parameters<typeof quality>) =>
	quality(...args).tips.filter(
		(tip) => !/^(?:Zahl|Monat|Wochentag|Einschränkung) fehlt · /u.test(tip),
	);
test("editorial rules preserve baselines, agency and level without leaking review notes", () => {
	const p = draftPrompt({ ...a, ...{ note: "privat" } });
	expect(JSON.parse(p).version).toBe(9.1);
	expect(p).toContain("Vergleichszeitraum");
	expect(p).toContain("Perfekt");
	expect(p).not.toContain("privat");
});
test("measurement counts decimal percentages, dates and sentence boundaries", () => {
	const text =
		"Am 4. Januar lag der Anteil bei 2,1 Prozent. Im Mai waren es 3 Prozent.";
	expect(quality(text, a).sentences).toBe(2);
	expect(styleTips(text, a)).toEqual([]);
	const dense = "Der Anteil stieg von 2,1 Prozent auf 3 Prozent.";
	expect(quality(dense, a).tips.join()).toContain("Prozentangaben");
	expect(styleTips(dense, { ...a, level: "B2" })).toEqual([]);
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
	expect(quality("Kurz.", a).automatic).toBe("blocked");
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
		expect(p.didaktik.join()).toContain("Lernwörter");
		return JSON.stringify({
			source: false,
			language: true,
			teaching: false,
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
		styleTips(
			"Prozentpunkte messen den Abstand zwischen zwei Prozentwerten. Eine Billion sind tausend Milliarden.",
			b,
		),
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
	expect(styleTips("Alle können mitmachen.", a)).toEqual([]);
});

test("flag an undated event and fragmented prose, allow dated and recurring events", () => {
	const tips = (s: string) => quality(s, a).tips.join();
	expect(
		tips("Am Mittwoch öffnet die Werkstatt.\nDer Kurs beginnt.\nAlle sind da."),
	).toMatch(/Datum.*Absätze/);
	expect(tips("Am Mittwoch, dem 5. Mai, öffnet die Werkstatt.")).not.toContain(
		"Datum",
	);
	expect(tips("Jeden Mittwoch öffnet die Werkstatt.")).not.toContain("Datum");
	expect(tips("Am 5. Mai ist das Fest. Bis Montag anmelden.")).toContain(
		"Datum",
	);
	expect(tips("Im Jahr 2026 waren es 20000 Bücher.")).toContain("Tausender");
	expect(tips("Im Jahr 2026 waren es 20.000 Bücher.")).not.toContain(
		"Tausender",
	);
	expect(tips("Die Gruppen haben alles auf sich vereint.")).toContain("direkt");
});
test("separate glossary warnings from prose and catch unsupported claims and grammar risks", () => {
	const terms = [
		{
			...a.terms[0],
			definition:
				"Situations, in denen eine außergewöhnliche Niederschlagswahrscheinlichkeit vorliegt.",
			examples: [
				"Die Pakete müssen sortieren werden.",
				"In Deutschland kostet Brot 5 Euro.",
			],
		},
	];
	const q = quality(a.text, { ...a, terms });
	expect(q.tips).toEqual(quality(a.text, a).tips);
	expect(q.vocabulary.join()).toMatch(/Deutsch.*A2.*Partizip.*Tatsachenbehauptung/);
	expect(
		quality(a.text, {
			...a,
			terms: [
				{
					...terms[0],
					definition: "Wasser fällt vom Himmel.",
					examples: ["Wir bleiben zu Hause.", "Die Straße ist nass."],
				},
			],
		}).vocabulary,
	).toEqual([]);
});
test("critic sees separate vocabulary warnings and cannot clear a broken passive", async () => {
	const entries = a.terms.map(({ surface, definition, examples }) => ({
		surface,
		definition,
		examples,
	}));
	entries[0].examples = [
		"Die Autos müssen reparieren werden.",
		"Ich repariere mein Rad.",
	];
	const result = await trial(a, "empty", async (prompt) => {
		const p = JSON.parse(prompt);
		if (p.task === "draft") return JSON.stringify({ text: a.text });
		if (p.task === "words") return JSON.stringify({ entries });
		expect(p.didaktik.join()).toContain("Partizip");
		return JSON.stringify({
			source: true,
			language: true,
			teaching: true,
			issues: [],
		});
	});
	expect(result.status).toBe("held");
});
test("accept German grouping only for the same quantity and unit", () => {
	const check = (text: string) =>
		parseDraft(JSON.stringify({ text }), [
			{
				statement: "21300 Euro und tausend Milliarden",
				certainty: "confirmed",
			},
		]);
	expect(check("21.300 Euro und 1.000 Milliarden.")).toBeTruthy();
	for (const wrong of [
		"21.30 Euro",
		"21,300 Euro",
		"21.301 Euro",
		"21.300 Prozent",
		"21.300.000 Euro",
	])
		expect(check(wrong)).toBeNull();
});

test("hold obvious English definitions despite a positive model review", async () => {
	const entries = a.terms.map(({ surface, definition, examples }) => ({
		surface,
		definition,
		examples,
	}));
	entries[0].definition = "Situations, in denen sich Wege kreuzen.";
	const result = await trial(a, "empty", async (prompt) => {
		const p = JSON.parse(prompt);
		return JSON.stringify(
			p.task === "draft"
				? { text: a.text }
				: p.task === "words"
					? { entries }
					: { source: true, language: true, teaching: true, issues: [] },
		);
	});
	expect(result.status).toBe("held");
});
