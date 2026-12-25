import { expect, it } from "vitest";
import { articleLink, monthDays, termLabel } from "../src/lib/reading";

it("starts weeks on Monday and handles leap days", () => {
	expect(monthDays("2028-02")).toHaveLength(30);
	expect(monthDays("2028-02").at(-1)).toBe("2028-02-29");
	expect(monthDays("2026-12")[0]).toBeNull();
});
it("keeps article links scoped and independent of level", () => {
	expect(articleLink("2026/12/20/bus/")).toBe("/kurzblatt/2026/12/20/bus/");
});
it("distinguishes senses without repeating definitions for unique words", () => {
	const terms = [
		{ lemma: "Ernte", senseId: "menge", definition: "Die Menge." },
		{ lemma: "Tonne", senseId: "tonne", definition: "Ein Gewicht." },
		{ lemma: "Ernte", senseId: "arbeit", definition: "Die Arbeit." },
	];
	expect(terms.map((term) => termLabel(term, terms))).toEqual([
		"Ernte · Die Menge.",
		"Tonne",
		"Ernte · Die Arbeit.",
	]);
});
it("uses short editorial labels for distinct senses", () => {
	const terms = [
		{
			lemma: "Ernte",
			senseId: "menge",
			definition: "Die Menge.",
			senseLabel: "Menge",
		},
		{
			lemma: "Ernte",
			senseId: "arbeit",
			definition: "Die Arbeit.",
			senseLabel: "Arbeit",
		},
	];
	expect(terms.map((term) => termLabel(term, terms))).toEqual([
		"Ernte (Menge)",
		"Ernte (Arbeit)",
	]);
});
