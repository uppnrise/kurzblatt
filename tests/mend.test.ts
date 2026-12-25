import { expect, test } from "vitest";
import { mendEntry } from "../scripts/news/mend.ts";
import { entryFormatIssues } from "../src/lib/content.ts";

test("mends a comma at the start and a missing full stop, and reports each change", () => {
	const m = mendEntry({
		definition: "Der Abend davor",
		examples: [", am Vorabend packe ich meine Tasche.", "Am Vorabend lese ich"],
	});
	expect(m.definition).toBe("Der Abend davor.");
	expect(m.examples).toEqual([
		"Am Vorabend packe ich meine Tasche.",
		"Am Vorabend lese ich.",
	]);
	expect(m.changes).toEqual([
		"Erklärung · Punkt ergänzt.",
		"Beispiel 1 · Komma am Satzanfang entfernt.",
		"Beispiel 2 · Punkt ergänzt.",
	]);
	expect(entryFormatIssues(m.definition, m.examples)).toEqual([]);
});
test("leaves a correct entry and its closing quotes untouched", () => {
	const entry = {
		definition: "Eine Frage mit „Ja“ oder „Nein“.",
		examples: ["Sagt er „Nein“?", "Er sagt: „Das ist gut.“"],
	};
	const m = mendEntry(entry);
	expect(m.definition).toBe(entry.definition);
	expect(m.examples).toEqual(entry.examples);
	expect(m.changes).toEqual([]);
});
test("does not touch the words of an entry and mending twice changes nothing", () => {
	const once = mendEntry({
		definition: "Hilfe bei Papieren ",
		examples: [",ein Satz", "Noch einer"],
	});
	expect(once.definition).toBe("Hilfe bei Papieren.");
	expect(once.examples).toEqual(["Ein Satz.", "Noch einer."]);
	const twice = mendEntry(once);
	expect(twice.definition).toBe(once.definition);
	expect(twice.examples).toEqual(once.examples);
	expect(twice.changes).toEqual([]);
});
