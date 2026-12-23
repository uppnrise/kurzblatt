import type { Article } from "../../src/lib/content.ts";
import { fieldTrial } from "./comprehension.ts";

type Fact = Article["facts"][number];
type Group = [
	start: string,
	rules?: Fact["constraints"],
	certainty?: Fact["certainty"],
];
// Editor-selected boundaries preserve dates, pronoun antecedents and linked conditions.
// The source packets stay unchanged so both scenarios can run on identical evidence.
const groups: Record<string, Group[]> = {
	fundbuero: [
		["Das Fundbüro", [{ anyOf: ["4. Januar 2027"] }]],
		[
			"Am alten Ort",
			[{ anyOf: ["keine Sachen mehr abholen", "nichts mehr abholen"] }],
		],
		[
			"Wer etwas",
			[
				{
					subject: "Ausweis",
					anyOf: ["zum Abholen", "bei der Abholung", "abholen"],
				},
				{ anyOf: ["kein Termin", "Termin ist nicht nötig", "ohne Termin"] },
			],
		],
	],
	backtag: [
		["Am 16.", [{ anyOf: ["16. Januar 2027"] }]],
		["Die Kinder bringen"],
		[
			"Eltern melden",
			[
				{
					subject: "12. Januar 2027",
					anyOf: ["telefonisch", "per Telefon", "anrufen"],
				},
			],
		],
	],
	faehre: [
		["Die Gemeinde"],
		["Der Verein Inselleben", undefined, "confirmed"],
		["Die Fähre soll"],
		[
			"Im Sommer 2024",
			[{ anyOf: ["nur bis zum Hafen", "nur zum Hafen"] }],
			"confirmed",
		],
	],
	apfelernte: [
		["Die Obstbauern"],
		["Dafür haben", [{ anyOf: ["20 Betriebe", "20 Betrieben"] }], "confirmed"],
		["Im Vorjahr", [{ anyOf: ["810 Tonnen"] }]],
		["Die Ernte beginnt", [{ anyOf: ["November"] }], "confirmed"],
	],
	werkstatt: [
		["Die Werkstatt in"],
		["Die Werkstatt zählt", [{ anyOf: ["Personen", "Menschen"] }]],
		[
			"Von den 600",
			[
				{ subject: "240", anyOf: ["Küchengeräte"] },
				{ subject: "180", anyOf: ["Ersatzteil"] },
			],
		],
		[
			"Ein Toaster mit",
			[
				{
					anyOf: [
						"erfolglose Versuche",
						"erfolglose Reparaturen",
						"gescheiterte Versuche",
					],
				},
			],
		],
	],
};
export const structuredTrial = fieldTrial.map((a) => {
	const source = a.facts[0];
	const plan = groups[a.slug];
	const starts = plan.map(([marker]) => source.statement.indexOf(marker));
	const assigned = (source.constraints ?? []).map((rule) => {
		const index = starts.findIndex((start, i) => {
			const text = source.statement.slice(start, starts[i + 1]);
			return (rule.subject ? [rule.subject] : rule.anyOf).some((w) =>
				text.includes(w),
			);
		});
		if (index < 0) throw Error(a.slug);
		return { index, rule };
	});
	const facts = plan.map(([, rules, certainty], i): Fact => {
		const start = starts[i],
			end = starts[i + 1] ?? source.statement.length;
		if (start < 0 || start >= end || (!i && start !== 0)) throw Error(a.slug);
		const statement = source.statement.slice(start, end).trim();
		const constraints = [
			...assigned.filter((r) => r.index === i).map((r) => r.rule),
			...(rules ?? []),
		];
		const words = source.learningWords?.filter((w) => statement.includes(w));
		return {
			id: `f${i + 1}`,
			sourceId: source.sourceId,
			locator: source.locator,
			statement,
			core: true,
			certainty: certainty ?? source.certainty,
			...(words?.length ? { learningWords: words } : {}),
			...(!i && source.officialNames
				? { officialNames: source.officialNames }
				: {}),
			...(constraints.length ? { constraints } : {}),
		};
	});
	return { ...a, structured: true, facts, factIds: facts.map((f) => f.id) };
});
