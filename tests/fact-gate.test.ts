import { expect, test } from "vitest";
import { factGate } from "../scripts/news/facts.ts";

const notice =
	"Die Kasse wird vom 11. bis einschließlich 15. Januar 2027 an den Seiteneingang verlegt. Die Zahlung ist dort ausschließlich in bar möglich. Bereits erworbene Mehrfachkarten behalten ihre Gültigkeit.";
const good = [
	{
		id: "f1",
		statement: "Vom 11. bis 15. Januar 2027 ist die Kasse am Seiteneingang.",
		span: "vom 11. bis einschließlich 15. Januar 2027 an den Seiteneingang verlegt",
		modality: "confirmed",
	},
	{
		id: "f2",
		statement: "Dort kann man nur bar bezahlen.",
		span: "ausschließlich in bar möglich",
		modality: "restriction",
	},
	{
		id: "f3",
		statement: "Bereits gekaufte Mehrfachkarten gelten weiter.",
		span: "Bereits erworbene Mehrfachkarten behalten ihre Gültigkeit",
		modality: "confirmed",
	},
];
const issues = (facts: typeof good) => factGate(notice, facts);

test("facts that quote the notice and keep its anchors pass", () => {
	expect(issues(good)).toEqual([]);
});
test("a span that is not in the notice is rejected", () => {
	const bad = [
		{ ...good[0], span: "Die Kasse zieht im Februar um" },
		...good.slice(1),
	];
	expect(issues(bad).join()).toContain("Beleg fehlt");
});
test("a number, month or restriction word of the notice that no fact keeps is reported", () => {
	const dropped = good.filter((f) => f.id !== "f2");
	expect(issues(dropped).join()).toContain("Einschränkung fehlt");
	const noYearDay = [
		{ ...good[0], statement: "Die Kasse ist am Seiteneingang." },
		...good.slice(1),
	];
	expect(issues(noYearDay).join()).toMatch(/Zahl fehlt · 11/);
});
test("a figure that the notice does not contain is rejected", () => {
	const invented = [
		{
			...good[1],
			statement: "Dort kann man nur bar bezahlen, höchstens 50 Euro.",
		},
		good[0],
		good[2],
	];
	expect(issues(invented).join()).toContain("Zahl erfunden · 50");
});
test("an unknown modality is rejected", () => {
	const odd = [{ ...good[0], modality: "wichtig" }, ...good.slice(1)];
	expect(issues(odd).join()).toContain("Modalität unbekannt");
});
