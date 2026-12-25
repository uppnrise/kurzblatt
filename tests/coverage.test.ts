import { expect, test } from "vitest";
import { quality } from "../scripts/news/quality.ts";
import { loadContent } from "../src/lib/content.ts";
import { coverageIssues, headlineHints } from "../src/lib/coverage.ts";

type Evidence = Parameters<typeof coverageIssues>[1];
const evidence = (statement: string, title = "", extra = ""): Evidence =>
	({
		title,
		factIds: ["f1"],
		facts: [
			{ id: "f1", statement, locator: "x", certainty: "confirmed" },
			...(extra
				? [{ id: "f2", statement: extra, locator: "y", certainty: "confirmed" }]
				: []),
		],
	}) as unknown as Evidence;
const issues = (text: string, e: Evidence) => coverageIssues(text, e).join("\n");

test("a draft that carries every anchor of the evidence has no coverage issue", () => {
	const e = evidence(
		"Die Abfuhr wird vom 8. auf den 12. Januar 2027 verlegt. Gehwege sind freizuhalten.",
	);
	expect(
		coverageIssues(
			"Die Abfuhr wird vom 8. auf den 12. Januar verlegt. Gehwege müssen frei bleiben.",
			e,
		),
	).toEqual([]);
});
test("flags a number from the evidence that the draft drops", () => {
	const e = evidence("Es kamen 7.200 von 8.000 Bechern zurück.");
	const out = issues("Es kamen 7.200 Becher zurück.", e);
	expect(out).toContain("Zahl fehlt · 8.000");
	expect(out).not.toContain("Zahl fehlt · 7.200");
});
test("accepts the same number in another written form", () => {
	expect(
		coverageIssues(
			"Es kamen 7200 von 8000 Bechern zurück. Das Ergebnis war zwei Prozent besser.",
			evidence("Es kamen 7.200 von 8.000 Bechern zurück. Das waren 2 Prozent."),
		),
	).toEqual([]);
	expect(
		coverageIssues(
			"Der Wert liegt bei 2,5 Prozent.",
			evidence("Der Wert lag bei 2,5 Prozent."),
		),
	).toEqual([]);
});
test("does not require years or ordinal period names", () => {
	expect(
		coverageIssues(
			"Die Zahl gilt für das dritte Quartal.",
			evidence("Im 3. Quartal 2026 stieg die Zahl."),
		),
	).toEqual([]);
});
test("counts the headline as coverage", () => {
	const e = evidence("Der Bericht erscheint im März 2027.", "Bericht im März");
	expect(coverageIssues("Die Stadt prüft das Thema.", e)).toEqual([]);
});
test("flags a month or weekday that the draft drops", () => {
	const e = evidence(
		"Das Fest fand im September statt. Die Durchfahrt gilt von Montag bis Freitag.",
	);
	const out = issues("Das Fest fand statt. Die Durchfahrt gilt werktags.", e);
	expect(out).toContain("Monat fehlt · September");
	expect(out).toContain("Wochentag fehlt · Montag");
	expect(out).toContain("Wochentag fehlt · Freitag");
});
test("flags a dropped restriction and accepts equivalent wording", () => {
	const e = evidence("Der Zugang erfolgt ausschließlich über den Seiteneingang.");
	expect(issues("Der Zugang erfolgt über den Seiteneingang.", e)).toContain(
		"Einschränkung fehlt · nur",
	);
	expect(
		coverageIssues("Man kommt nur über den Seiteneingang hinein.", e),
	).toEqual([]);
	expect(
		coverageIssues(
			"Mindestens die Hälfte der Anträge dauerte 24 Tage oder mehr.",
			evidence("Bei mindestens der Hälfte der Anträge waren es mindestens 24 Tage."),
		),
	).toEqual([]);
	expect(
		coverageIssues(
			"Die Zeiten bleiben gleich.",
			evidence("Die Öffnungszeiten bleiben unverändert."),
		),
	).toEqual([]);
});
test("does not flag a paraphrase that keeps the content words", () => {
	expect(
		coverageIssues(
			"Schon gekaufte Mehrfachkarten bleiben gültig. Der Eingang am Mühlenweg hat keine Stufen.",
			evidence(
				"Bereits erworbene Mehrfachkarten behalten ihre Gültigkeit. Der Eingang am Mühlenweg hat keine Stufen.",
			),
		),
	).toEqual([]);
});
test("flags a dropped qualifier on a retained statement", () => {
	expect(
		issues(
			"Mehrfachkarten bleiben gültig.",
			evidence("Bereits erworbene Mehrfachkarten behalten ihre Gültigkeit."),
		),
	).toContain("Einschränkung fehlt · bereits");
});
test("accepts a date range that leaves out the year", () => {
	const e = evidence("Vom 11. bis 15. Januar 2027 wird gebaut.");
	expect(coverageIssues("Vom 11. bis 15. Januar wird gebaut.", e)).toEqual([]);
});
test("ignores evidence that is not selected for the article", () => {
	const e = evidence("Es gab 5 Fälle.", "", "Der Preis beträgt 99 Euro.");
	expect(coverageIssues("Es gab 5 Fälle.", e)).toEqual([]);
});
test("the desk shows coverage as a hint and does not block", () => {
	const a = loadContent("tests/fixtures/demo")[0].articles[0];
	const more = {
		...a,
		facts: a.facts.map((f) => ({ ...f, statement: `${f.statement} Es kamen 4711 Gäste.` })),
	};
	const report = quality(a.text, more);
	expect(report.tips.join("\n")).toContain("Zahl fehlt · 4711");
	expect(report.errors.join("\n")).not.toContain("4711");
	expect(report.automatic).not.toBe("blocked");
});
test("a four-digit quantity is not mistaken for a year", () => {
	expect(
		issues("Es gab Kosten.", evidence("Die Kosten betragen 2000 Euro.")),
	).toContain("Zahl fehlt · 2000");
	expect(
		coverageIssues("Es gab Kosten.", evidence("Im Januar 2027 gab es Kosten.")),
	).toEqual(["Monat fehlt · Januar"]);
});

const heads = (title: string, statement = "Der Zugang erfolgt über den Seiteneingang.") =>
	headlineHints(evidence(statement, title)).join("\n");
test("does not require a verb, nominal headlines are ordinary here", () => {
	for (const title of [
		"Stadtfest Weidenbrück 2026",
		"Bänke am Fluss",
		"Sperrmüll im Ortsteil West wird später abgeholt",
	])
		expect(heads(title), title).toBe("");
});
test("flags a headline that announces the result of a review or open decision", () => {
	const statement =
		"Die Verwaltung wurde mit der Prüfung einer Öffnung beauftragt. Ein Beschluss wurde nicht gefasst.";
	expect(heads("Der Hof öffnet für Radfahrer", statement)).toContain(
		"Prüfung oder offene Entscheidung",
	);
	expect(heads("Kranichsfeld prüft eine Radverbindung", statement)).toBe("");
	expect(heads("Der Hof soll für Radfahrer öffnen", statement)).toBe("");
});
test("an editor's explicit headline wording replaces the heuristics", () => {
	const e = evidence("Ein Beschluss wurde nicht gefasst.", "Hof-Öffnung");
	expect(headlineHints({ ...e, facts: e.facts.map((f) => ({ ...f, headlineAnyOf: ["Hof"] })) })).toEqual([]);
});
test("the desk shows headline hints without blocking", () => {
	const a = loadContent("tests/fixtures/demo")[0].articles[0];
	const open = {
		...a,
		title: "Der Markt bekommt einen Bus",
		facts: a.facts.map((f) => ({
			...f,
			statement: `${f.statement} Ein Beschluss wurde nicht gefasst.`,
		})),
	};
	const report = quality(a.text, open);
	expect(report.tips.join("\n")).toContain("Prüfung oder offene Entscheidung");
	expect(report.automatic).not.toBe("blocked");
});

test("flags a boundary that the draft turns from inclusive to exclusive", () => {
	const flip = (statement: string, text: string) =>
		issues(text, evidence(statement));
	expect(
		flip("Abstellen frühestens ab 18 Uhr.", "Erst nach 18 Uhr abstellen."),
	).toContain("Grenze prüfen · „ab 18 Uhr“");
	expect(flip("Anmeldung bis 7 Uhr.", "Anmeldung vor 7 Uhr.")).toContain(
		"Grenze prüfen · „bis 7 Uhr“",
	);
	expect(
		flip("Wartezeit mindestens 24 Tage.", "Mehr als 24 Tage Wartezeit."),
	).toContain("Grenze prüfen · „mindestens 24“");
	expect(
		flip("Wartezeit höchstens 24 Tage.", "Weniger als 24 Tage Wartezeit."),
	).toContain("Grenze prüfen · „höchstens 24“");
});
test("keeps the boundary when the wording or the value differs", () => {
	expect(
		coverageIssues("Ab 18 Uhr abstellen.", evidence("Abstellen ab 18 Uhr.")),
	).toEqual([]);
	expect(
		issues("Nach 17 Uhr abstellen.", evidence("Abstellen ab 18 Uhr.")),
	).not.toContain("Grenze prüfen");
	expect(
		issues(
			"Ab 18 Uhr abstellen. Nach 18 Uhr ist es dunkel.",
			evidence("Abstellen ab 18 Uhr."),
		),
	).not.toContain("Grenze prüfen");
});
test("flags a dropped end point such as the end of an event", () => {
	const e = evidence(
		"Bis zum Veranstaltungsende wurden 7.200 Becher abgegeben.",
	);
	expect(issues("Es wurden 7.200 Becher abgegeben.", e)).toContain(
		"Zeitbezug fehlt · bis zum Veranstaltungsende",
	);
	for (const text of [
		"Bis zum Ende des Festes gaben Gäste 7.200 Becher ab.",
		"Bis Festende kamen 7.200 Becher zurück.",
		"Das Fest endete, 7.200 Becher waren zurück.",
	])
		expect(coverageIssues(text, e), text).toEqual([]);
});
