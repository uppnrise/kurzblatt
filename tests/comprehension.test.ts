import { expect, test } from "vitest";
import {
	comprehension,
	datedEvents,
	fieldTrial,
	summarizeTrial,
} from "../scripts/news/comprehension.ts";
import { draftPrompt, problems, trial } from "../scripts/news/editorial.ts";
import { vocabularyChecks } from "../scripts/news/quality.ts";
import { evidenceIssues, learningWords } from "../src/lib/fidelity.ts";

test("fictional comprehension edition covers five distinct events without dictionary hints", () => {
	expect(comprehension.map((a) => a.level)).toEqual([
		"A2",
		"A2",
		"B1",
		"B1",
		"B2",
	]);
	expect(new Set(comprehension.map((a) => a.id)).size).toBe(5);
	const prompts = comprehension.map((a) => JSON.parse(draftPrompt(a)));
	for (const p of prompts) {
		expect(p.terms).toBeUndefined();
		expect(p.facts.length).toBeGreaterThan(0);
		expect(
			p.facts.every((f: { certainty: string }) => f.certainty === "confirmed"),
		).toBe(true);
		expect(Buffer.byteLength(JSON.stringify(p))).toBeLessThan(6500);
	}
	const evidence = prompts.map((p) => JSON.stringify(p.facts));
	expect(evidence[0]).toContain("Anmeldung");
	expect(evidence[1]).toContain("pro Person");
	expect(evidence[2]).toContain("Prozentpunkte");
	expect(evidence[3]).toContain("Durchschnitt");
	expect(evidence[4]).toContain("Milliarden");
});
test("unsupported units never reach vocabulary or review", async () => {
	const tasks: string[] = [];
	const result = await trial(comprehension[4], "empty", async (prompt) => {
		tasks.push(JSON.parse(prompt).task);
		return JSON.stringify({ text: "900 Billionen Euro." });
	});
	expect(problems("1 Milliarde Euro.", comprehension[4])).toContain(
		"Fakten oder Format",
	);
	expect(problems("1 Billion Euro.", comprehension[4])).not.toContain(
		"Fakten oder Format",
	);
	expect(result.status).toBe("held");
	expect(tasks).toEqual(["draft", "draft"]);
});

test("hold undated core events before spending any trial budget", async () => {
	const result = await trial(comprehension[0], "empty", async () => {
		throw Error("unexpected model call");
	});
	expect(result.status).toBe("held");
	expect(result.feedback?.join()).toContain("Datum");
});
const dated = {
	...comprehension[0],
	facts: comprehension[0].facts.map((f) => ({
		...f,
		statement: f.statement
			.replace("Am Freitag", "Am Freitag, dem 8. Mai")
			.replace("bis Donnerstag", "bis Donnerstag, den 7. Mai"),
	})),
};
test("one length repair includes the previous draft and the measured gap", async () => {
	const prompts: Record<string, string>[] = [];
	await trial(dated, "empty", async (prompt) => {
		prompts.push(JSON.parse(prompt));
		return JSON.stringify({ text: "Die Sternwarte öffnet." });
	});
	expect(prompts).toHaveLength(2);
	expect(prompts[0].revision).toBeUndefined();
	expect(prompts[1].revision).toMatchObject({
		entwurf: "Die Sternwarte öffnet.",
		fehlendeWörter: 57,
	});
});

test("shared percentage unit applies to both ends of a German range only", () => {
	const a = comprehension[2];
	const check = (text: string) =>
		problems(text, a).includes("Fakten oder Format");
	expect(check("Der Anteil stieg von 30 auf 35 Prozent.")).toBe(false);
	expect(check("Der Anteil stieg von 31 auf 35 Prozent.")).toBe(true);
	expect(check("Von 30 auf 35 Prozentpunkte.")).toBe(true);
	expect(check("30 Kinder gehen zu Fuß.")).toBe(true);
	expect(check("Von 2025 auf 35 Prozent.")).toBe(true);
});

test("no revision context for an invalid figure", async () => {
	const prompts: Record<string, string>[] = [];
	await trial(dated, "empty", async (prompt) => {
		prompts.push(JSON.parse(prompt));
		return JSON.stringify({ text: "Die Sternwarte öffnet um 23 Uhr." });
	});
	expect(prompts).toHaveLength(2);
	expect(prompts[1].revision).toBeUndefined();
});

test("equivalent German scale spelling preserves the unit", () => {
	const a = comprehension[4];
	const check = (text: string) =>
		problems(text, a).includes("Fakten oder Format");
	expect(check("1000 Milliarden Euro")).toBe(false);
	expect(check("1000 Millionen Euro")).toBe(true);
	expect(check("1000 Euro")).toBe(true);
});

test("dated fixtures leave both undated originals blocked", () => {
	expect(datedEvents).toHaveLength(2);
	for (const [i, story] of datedEvents.entries()) {
		expect(evidenceIssues(story)).toEqual([]);
		expect(story.facts[0].statement).toContain("2027");
		expect(evidenceIssues(comprehension[i]).join()).toContain("Datum");
	}
});

test("fresh trial covers five eligible stories with explicit learning targets", () => {
	expect(fieldTrial.map((a) => a.level)).toEqual([
		"A2",
		"A2",
		"B1",
		"B1",
		"B2",
	]);
	expect(new Set([...comprehension, ...fieldTrial].map((a) => a.id)).size).toBe(
		10,
	);
	for (const a of fieldTrial) {
		expect(evidenceIssues(a)).toEqual([]);
		expect(learningWords(a).length).toBeGreaterThan(0);
		expect(a.facts[0].statement).toContain("2027");
		expect(Buffer.byteLength(draftPrompt(a))).toBeLessThan(6500);
		expect(problems(a.facts[0].statement, a)).toEqual([]);
	}
});

test("field trial keeps all three steps within the request limit", async () => {
	for (const a of fieldTrial) {
		const tasks: string[] = [];
		const text = a.facts[0].statement;
		const result = await trial(a, "empty", async (prompt) => {
			const { task } = JSON.parse(prompt);
			tasks.push(task);
			expect(
				Buffer.byteLength(prompt),
				`${a.slug} ${task}`,
			).toBeLessThanOrEqual(6500);
			if (task === "draft") return JSON.stringify({ text });
			if (task === "words")
				return JSON.stringify({
					entries: [
						...new Set([
							...learningWords(a),
							...(text.match(/\p{L}{4,}/gu) ?? []),
						]),
					]
						.slice(0, 5)
						.map((surface) => ({
							surface,
							definition: "Das ist eine kurze Erklärung.",
							examples: [
								"Hier steht ein Beispiel.",
								"Hier steht ein anderer Satz.",
							],
						})),
				});
			return JSON.stringify({
				source: true,
				language: true,
				teaching: true,
				issues: [],
			});
		});
		expect(tasks).toEqual(["draft", "words", "review"]);
		expect(result.status).toBe("manual");
	}
});

test("separates draft acceptance, model holds, and manual review after repair", () => {
	expect(
		summarizeTrial([
			{ drafts: 1, accepted: true, status: "manual" },
			{ drafts: 1, accepted: true, status: "held" },
			{ drafts: 2, accepted: true, status: "manual" },
			{ drafts: 2, accepted: false, status: "held" },
			{ drafts: 0, accepted: false, status: "held" },
		]),
	).toEqual({
		stories: 5,
		firstDraftAccepted: 2,
		firstPassManual: 1,
		repairedManual: 1,
		held: 3,
	});
});

test("do not spend on vocabulary or review when a required form is absent", async () => {
	const a = fieldTrial[0];
	for (const missing of ["draft", "words"]) {
		const tasks: string[] = [];
		const result = await trial(a, "empty", async (prompt) => {
			const { task } = JSON.parse(prompt);
			tasks.push(task);
			const text = a.facts[0].statement;
			if (task === "draft")
				return JSON.stringify({
					text: missing === "draft" ? text.replace("Ausweis", "Pass") : text,
				});
			return JSON.stringify({
				entries: ["Fundbüro", "Rathaus", "Stock", "Aufzug", "Briefkasten"].map(
					(surface) => ({
						surface,
						definition: "Test",
						examples: ["Ein Satz.", "Noch ein Satz."],
					}),
				),
			});
		});
		expect(tasks).toEqual(
			missing === "draft" ? ["draft", "draft"] : ["draft", "words"],
		);
		expect(result.status).toBe("held");
		expect(result.feedback?.join()).toContain("Ausweis");
	}
});

test("flag recycled examples and long A2 examples as teaching hints", () => {
	const entries = [
		{
			surface: "Topf",
			definition: "Darin kocht man.",
			examples: ["Ich stelle den Topf auf den Tisch.", "Im Topf ist Wasser."],
		},
		{
			surface: "Tisch",
			definition: "Ein Möbelstück.",
			examples: [
				"Ich stelle den Topf auf den Tisch.",
				"Ich stelle den Tisch in den Garten, weil wir heute alle draußen essen wollen.",
			],
		},
	];
	const report = vocabularyChecks("A2", entries);
	expect(report.errors).toEqual([]);
	expect(report.tips).toHaveLength(2);
	expect(report.tips[0]).toContain("Topf");
	expect(report.tips[1]).toContain("A2");
	expect(vocabularyChecks("B1", entries).tips).toHaveLength(1);
});
