import { expect, test } from "vitest";
import { vocabularyChecks } from "../scripts/news/quality.ts";
import { missingDate } from "../src/lib/fidelity.ts";

test("recurring weekday hours do not mask separate deadlines", () => {
	const schedule = "werktags von Montag bis Freitag zwischen 7 und 9 Uhr";
	expect(missingDate(schedule)).toBe(false);
	expect(missingDate(schedule + ". Bitte bis Donnerstag anmelden.")).toBe(true);
	expect(
		missingDate("Die Straße bleibt von Montag bis Freitag gesperrt."),
	).toBe(true);
	expect(missingDate("Anmeldung bis Freitag um 7 Uhr.")).toBe(true);
});
test("rejects stray leading commas but allows punctuation in a sentence", () => {
	const entry = {
		surface: "Vorabend",
		definition: "Der Abend davor.",
		examples: [
			"Am Vorabend packe ich meine Tasche.",
			" ,Am Vorabend lese ich.",
		],
	};
	expect(vocabularyChecks("A2", [entry]).errors.join()).toContain("Beispiel 2");
	expect(
		vocabularyChecks("A2", [
			{ ...entry, examples: ["Am Vorabend essen wir Brot, Käse und Obst."] },
		]).errors,
	).toEqual([]);
});
test("flags a definition that repeats the headword as an editorial hint", () => {
	const entry = {
		surface: "Befunde",
		definition: "Neue Informationen oder Befunde aus der Forschung.",
		examples: [],
	};
	expect(vocabularyChecks("B1", [entry]).tips.join()).toContain("Befunde");
	expect(
		vocabularyChecks("B1", [
			{ ...entry, definition: "Was man durch eine Untersuchung erfährt." },
		]).tips,
	).toEqual([]);
});
test("requires closing punctuation in definitions and examples", () => {
	const entry = {
		surface: "Vorabend",
		definition: "Der Abend vor einem Tag",
		examples: ["Am Vorabend packe ich meine Tasche", "Der Vorabend ist ruhig."],
	};
	const errors = vocabularyChecks("A2", [entry]).errors.join();
	expect(errors).toContain("Erklärung · Satzzeichen am Ende");
	expect(errors).toContain("Beispiel 1 · Satzzeichen am Ende");
	expect(errors).not.toContain("Beispiel 2");
	expect(
		vocabularyChecks("A2", [
			{
				...entry,
				definition: "Der Abend vor einem Tag.",
				examples: ["Ich komme heute.", "Warum nicht?"],
			},
		]).errors,
	).toEqual([]);
});
test("a definition that only opens with its headword is not flagged, a repeat inside it is", () => {
	const tips = (surface: string, definition: string) =>
		vocabularyChecks("B1", [{ surface, definition, examples: [] }]).tips.join();
	expect(
		tips("Median", "Der Median ist der mittlere Wert in einer Reihe."),
	).toBe("");
	expect(
		tips(
			"anmelden",
			"Anmelden heißt: Man sagt offiziell, dass man mitmachen will.",
		),
	).toBe("");
	expect(
		tips("Gemeinde", "Die Gemeinde ist die kleinste Verwaltung in einem Ort."),
	).toBe("");
	expect(
		tips(
			"Bürgerbüro",
			"Im Bürgerbüro bekommen Menschen Hilfe bei Fragen zu Ämtern.",
		),
	).toBe("");
	expect(
		tips(
			"Erkenntnisse",
			"Neue Informationen oder Erkenntnisse aus der Forschung.",
		),
	).toContain("Erkenntnisse");
	expect(
		tips(
			"Verfahren",
			"Ein Verfahren ist ein Verfahren mit mehreren Schritten.",
		),
	).toContain("Verfahren");
});
test("number tip fires only when an example repeats a number from the story", () => {
	const entry = (example: string) => ({
		surface: "Quote",
		definition: "Die Quote zeigt, wie viele von hundert etwas getan haben.",
		examples: [example],
	});
	const body = "Nach einer Woche waren 95 Prozent der Becher zurück.";
	const tips = (example: string) =>
		vocabularyChecks("B1", [entry(example)], body)
			.tips.filter((t) => t.includes("Beispiel 1 · Zahl"))
			.join();
	expect(tips("In unserer Klasse hat jeder dritte Schüler ein Rad.")).toBe("");
	expect(tips("Ich stehe jeden Tag um 7 Uhr auf.")).toBe("");
	expect(tips("Im Verein sind 95 Prozent der Mitglieder gekommen.")).toContain(
		"Zahl aus der Meldung",
	);
	expect(tips("Es kamen 195 Leute.")).toBe("");
});
