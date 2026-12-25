import { expect, test } from "vitest";
import { missingDate } from "../src/lib/fidelity.ts";
import { vocabularyChecks } from "../scripts/news/quality.ts";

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
		examples: [
			"Am Vorabend packe ich meine Tasche",
			"Der Vorabend ist ruhig.",
		],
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
