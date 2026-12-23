import { expect, test } from "vitest";
import { fieldTrial } from "../scripts/news/comprehension.ts";
import { draftPrompt, problems, trial } from "../scripts/news/editorial.ts";
import { checks } from "../scripts/news/quality.ts";
import { structuredTrial } from "../scripts/news/structured.ts";
import { evidenceIssues, learningWords } from "../src/lib/fidelity.ts";

test("grouping preserves evidence verbatim including dates, metadata and original checks", () => {
	expect(structuredTrial).toHaveLength(5);
	for (const [i, a] of structuredTrial.entries()) {
		const source = fieldTrial[i];
		expect(a.facts.length).toBeGreaterThanOrEqual(3);
		expect(a.facts.map((f) => f.statement).join(" ")).toEqual(
			source.facts[0].statement,
		);
		expect(new Set(a.factIds).size).toBe(a.facts.length);
		expect(learningWords(a).sort()).toEqual(learningWords(source).sort());
		expect(problems(source.facts[0].statement, a)).toEqual([]);
		expect(
			evidenceIssues({ ...a, factIds: a.factIds.slice(1) }).length,
		).toBeGreaterThan(0);
		const p = JSON.parse(draftPrompt(a));
		expect(p.facts.map((f: { id: string }) => f.id)).toEqual(a.factIds);
		expect(p.version).toBe(9.3);
		expect(JSON.parse(draftPrompt(source)).version).toBe(9.1);
		expect(Buffer.byteLength(draftPrompt(a))).toBeLessThan(4900);
	}
});
test("missing exceptions and misleading ID rules stop before vocabulary", async () => {
	const omissions = [
		["Zum Abholen", "Zum Betreten"],
		["telefonisch", "online"],
		["nur bis zum Hafen", "bis zur Insel"],
		["freiwillig", ""],
		["Erfolglose Versuche fehlen in der Statistik.", ""],
	];
	for (const [i, a] of structuredTrial.entries()) {
		const tasks: string[] = [];
		const text = fieldTrial[i].facts[0].statement.replace(
			...(omissions[i] as [string, string]),
		);
		const result = await trial(a, "empty", async (prompt) => {
			const p = JSON.parse(prompt);
			tasks.push(p.task);
			if (tasks.length === 2) expect(p.feedback.join()).toContain("Beleg");
			return JSON.stringify({ text });
		});
		expect(result.status).toBe("held");
		expect(tasks).toEqual(["draft", "draft"]);
	}
});

test("guided drafts keep alternatives local and do not repeat them on retry", async () => {
	const a = { ...structuredTrial[1], guided: true };
	const prompts: string[] = [];
	await trial(a, "empty", async (prompt) => {
		prompts.push(prompt);
		return JSON.stringify({
			text: fieldTrial[1].facts[0].statement.replace("telefonisch", "online"),
		});
	});
	expect(prompts).toHaveLength(2);
	for (const p of prompts) {
		expect(JSON.parse(p).version).toBe(9.4);
		expect(p).not.toContain("per Telefon");
		expect(p).not.toContain("anyOf");
		expect(p).toContain("telefonisch");
	}
	expect(JSON.parse(prompts[1]).feedback.join()).toContain("f3");
});

test("flag an extra use of a previous year's quantity for editorial review", () => {
	const a = structuredTrial[3];
	const original = fieldTrial[3].facts[0].statement;
	const repeat = original.replace(
		"fast gleich.",
		"fast gleich, bei 810 Tonnen.",
	);
	const report = checks(repeat, a, []);
	expect(report.source.join()).toContain("810 Tonnen");
	expect(report.source.join()).toContain("Vorjahr");
	expect(problems(repeat, a)).toEqual([]);
	expect(checks(original, a, []).source.join()).not.toContain("810 Tonnen");
	expect(
		checks(original.replace("Im Vorjahr", "2027"), a, []).source.join(),
	).toContain("810 Tonnen");
	expect(
		checks(original.replace("Im Vorjahr", "Im vergangenen Jahr"), a, []).source,
	).toEqual([]);
});

test("warn on a verbatim packet despite paragraph and punctuation changes", () => {
	const a = structuredTrial[0];
	const text = a.facts.map((f) => f.statement).join("\n\n");
	expect(checks(text.replaceAll(".", ","), a, []).source.join()).toContain(
		"Wortlaut",
	);
	expect(
		checks(
			text.replace("Es gibt einen Aufzug", "Ein Aufzug ist vorhanden"),
			a,
			[],
		).source,
	).toEqual([]);
});
