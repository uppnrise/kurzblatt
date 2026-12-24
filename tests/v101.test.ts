import { expect, test } from "vitest";
import { claimPlan, localIssues } from "../scripts/news/claims.ts";
import { anchoredTrial } from "../scripts/news/notes.ts";
import { checks } from "../scripts/news/quality.ts";
import { evidenceIssues, fidelity } from "../src/lib/fidelity.ts";

test("a completed half-year cannot be reported before its close", () => {
	const a = { ...anchoredTrial[4], date: "2026-12-24" };
	expect(evidenceIssues(a).join()).toContain("Halbjahr 2027");
	expect(evidenceIssues({ ...a, date: "2027-07-01" })).toEqual([]);
	const report = {
		...a,
		facts: [
			{
				...a.facts[0],
				statement:
					"Die Werkstatt plant für das erste Halbjahr 2027 eine Aktion.",
				certainty: "planned" as const,
			},
		],
	};
	expect(evidenceIssues(report)).toEqual([]);
	expect(
		fidelity(
			"Die Werkstatt hat im zweiten Halbjahr 2027 insgesamt 600 Reparaturen abgeschlossen.",
			report,
		).join(),
	).toContain("Halbjahr 2027");
	expect(evidenceIssues({ ...a, date: "2027-05-01" }).length).toBeGreaterThan(
		0,
	);
});
test("A2 examples use independent, short sentences with varied constructions", () => {
	const terms = [
		{
			surface: "Teig",
			definition: "Eine Mischung.",
			examples: [
				"Die Kinder kneten den Teig.",
				"Sie kneteten den Teig, um Brot zu backen.",
			],
		},
		{
			surface: "Schürze",
			definition: "Ein Schutz.",
			examples: [
				"Er trug die Schürze, um sauber zu bleiben.",
				"Sie trägt die Schürze, um ihr Kleid zu schützen.",
			],
		},
	];
	const q = checks("Die Kinder kneten den Teig.", anchoredTrial[1], terms);
	expect(q.teaching.join()).toContain("Meldung");
	expect(q.teaching.join()).toContain("Präteritum");
	expect(q.teaching.join()).toContain("um … zu");
});
test.each([
	[0, 0, "Das Fundbüro zieht ins Kieseltal."],
	[0, 1, "Ab 4. Januar 2027 ist es im Rathaus geöffnet."],
	[0, 3, "Das Fundbüro ist im ersten Stock und hat einen Aufzug."],
	[1, 2, "Jedes Kind muss eine Schürze mitbringen."],
	[
		1,
		7,
		"Eltern müssen ihre Kinder telefonisch bis zum 12. Januar 2027 anmelden.",
	],
	[
		2,
		0,
		"Die Fähre von Bahnhof zur Insel ist für den Sommer 2027 in Schilfheim geplant.",
	],
	[2, 6, "Autos fahren weiterhin über die Brücke."],
	[3, 3, "Man zählt die Zahl der Äpfel an ausgewählten Bäumen."],
	[3, 4, "Der Obstverband schätzt das gesamte Tal."],
	[
		3,
		8,
		"Bis dahin kann ein Sturm möglicherweise Äpfel von den Bäumen reißen.",
	],
	[
		4,
		1,
		"Die Werkstatt in Moorwinkel hat im ersten Halbjahr 2027 insgesamt 600 abgeschlossene Reparaturen durchgeführt.",
	],
	[4, 11, "Erfolglose Versuche der Statistik sind ausgeschlossen."],
] as const)(
	"flag semantic drift in story %i note %i",
	(story, index, sentence) => {
		expect(
			localIssues(claimPlan(anchoredTrial[story])[index], sentence),
		).not.toEqual([]);
	},
);

test("do not treat a future event announced in the past as a completed report", () => {
	const a = { ...anchoredTrial[4], date: "2026-12-24" };
	const fact = {
		...a.facts[0],
		statement:
			"Die Stadt hat für das erste Halbjahr 2027 einen Kurs angekündigt.",
	};
	expect(evidenceIssues({ ...a, facts: [fact] })).toEqual([]);
});
test("an editor can require a planned headline and the same scope for cars", () => {
	const a = anchoredTrial[2];
	const b = {
		...a,
		title: "Eine Fähre für Schilfheim",
		facts: a.facts.map((f, i) =>
			i === 0
				? { ...f, headlineAnyOf: ["plant", "geplant"] }
				: i === 2
					? { ...f, constraints: [{ subject: "Autos", anyOf: ["sollen"] }] }
					: f,
		),
	};
	expect(evidenceIssues(b).join()).toContain("Überschrift");
	expect(
		evidenceIssues({ ...b, title: "Schilfheim plant eine Fähre" }),
	).toEqual([]);
	expect(
		fidelity(
			"Die Fähre ist geplant. Autos fahren weiter über die Brücke.",
			b,
		).join(),
	).toContain("Autos");
});
test("ask about the headline even when an editor did not specify wording", () => {
	const a = { ...anchoredTrial[2], title: "Eine Fähre für Schilfheim" };
	const text = a.facts.map((f) => f.statement).join(" ");
	expect(checks(text, a, []).source.join()).toContain("Überschrift");
	const revised = { ...a, title: "Schilfheim plant eine Fähre" };
	expect(checks(text, revised, []).source.join()).not.toContain("Überschrift");
});
