import { expect, test } from "vitest";
import { claimGate, sentencesOf } from "../scripts/news/sentence-claims.ts";

const notice =
	"Die Anmeldung für das Kindergartenjahr 2027/28 läuft vom 10. Januar bis zum 28. Februar 2027. Das neue Jahr beginnt im Herbst. Der Beitrag beträgt 120 Euro im Monat.";
const draft =
	"Die Anmeldung läuft vom 10. Januar bis zum 28. Februar 2027. Der Beitrag beträgt 120 Euro im Monat.";
const claims = [
	{
		sentence: "Die Anmeldung läuft vom 10. Januar bis zum 28. Februar 2027.",
		span: "vom 10. Januar bis zum 28. Februar 2027",
	},
	{
		sentence: "Der Beitrag beträgt 120 Euro im Monat.",
		span: "Der Beitrag beträgt 120 Euro im Monat",
	},
];
const run = (d = draft, c = claims) => claimGate(notice, d, c).join("\n");

test("sentences with a verbatim span that holds their figures pass", () => {
	expect(run()).toBe("");
});
test("a sentence without a claim is reported", () => {
	expect(run(`${draft} Alle Kinder sind willkommen.`)).toContain(
		"Satz ohne Prüfung",
	);
});
test("a claim for a sentence that is not in the draft is reported", () => {
	expect(
		run(draft, [...claims, { sentence: "Es gibt Eis.", span: "Eis" }]),
	).toContain("nicht im Entwurf");
});
test("an empty span marks a sentence without evidence", () => {
	expect(run(draft, [claims[0], { ...claims[1], span: "" }])).toContain(
		"Satz ohne Beleg",
	);
});
test("a span that is not in the notice is rejected", () => {
	expect(
		run(draft, [claims[0], { ...claims[1], span: "kostet 90 Euro" }]),
	).toContain("Beleg fehlt");
});
test("a figure that the cited span does not hold is reported even if the notice has it", () => {
	const made = `${draft} Das Kindergartenjahr beginnt am 28. Februar 2027.`;
	const withClaim = [
		...claims,
		{
			sentence: "Das Kindergartenjahr beginnt am 28. Februar 2027.",
			span: "Das neue Jahr beginnt im Herbst",
		},
	];
	const out = run(made, withClaim);
	expect(out).toContain("Zahl nicht im Beleg des Satzes");
	expect(out).toContain("Monat nicht im Beleg des Satzes");
});
test("a month the span lacks is reported on its own", () => {
	const made = "Der Beitrag beträgt 120 Euro im Januar.";
	expect(
		run(made, [
			{ sentence: made, span: "Der Beitrag beträgt 120 Euro im Monat" },
		]),
	).toContain("Monat nicht im Beleg des Satzes");
});
test("spacing, case and written time do not matter", () => {
	const n = "Die Kasse öffnet um 22.40 Uhr.";
	expect(
		claimGate(n, "Die Kasse öffnet um 22:40 Uhr.", [
			{
				sentence: "Die Kasse öffnet um 22:40 Uhr.",
				span: "die  Kasse öffnet um 22.40 Uhr",
			},
		]),
	).toEqual([]);
});
test("a date keeps its full stop, a sentence that ends in a number does not", () => {
	expect(
		sentencesOf(
			"Es läuft vom 10. Januar bis 28. Februar. Es kamen 20. Das war viel.",
		),
	).toEqual([
		"Es läuft vom 10. Januar bis 28. Februar.",
		"Es kamen 20.",
		"Das war viel.",
	]);
});
