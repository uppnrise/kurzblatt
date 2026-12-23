import { expect, test } from "vitest";
import { draftPrompt, trial } from "../scripts/news/editorial.ts";
import {
	anchoredTrial,
	notesTrial,
	wordOverlap,
} from "../scripts/news/notes.ts";
import { structuredTrial } from "../scripts/news/structured.ts";

test("V9.5 sends only the selected notes to the writer while retaining the original evidence", () => {
	expect(notesTrial).toHaveLength(5);
	for (const [i, a] of notesTrial.entries()) {
		expect(a.facts).toEqual(structuredTrial[i].facts);
		const prompt = draftPrompt(a);
		const p = JSON.parse(prompt);
		expect(p.version).toBe(9.5);
		expect(prompt).not.toContain("anyOf");
		expect(Buffer.byteLength(prompt)).toBeLessThan(4900);
		for (const [j, f] of a.facts.entries()) {
			const row = p.facts[j];
			expect(row.id).toBe(f.id);
			expect(row.statement).toBeUndefined();
			expect(row.notizen.length).toBeGreaterThan(0);
			expect(prompt).not.toContain(f.statement);
			expect(row.notizen.join(" ").match(/\d+/g)?.sort()).toEqual(
				f.statement.match(/\d+/g)?.sort(),
			);
		}
		const subset = JSON.parse(draftPrompt({ ...a, factIds: ["f2"] }));
		expect(subset.facts.map((f: { id: string }) => f.id)).toEqual(["f2"]);
	}
});
test("missing notes stop before the provider, never fall back to prose", async () => {
	const a = { ...notesTrial[0], notes: {} };
	const result = await trial(a, "empty", async () => {
		throw Error("provider called");
	});
	expect(result.status).toBe("held");
	expect(result.feedback?.join()).toContain("Notizen");
});
test("review sees full evidence and no writing notes", async () => {
	const a = notesTrial[0];
	const text = a.facts.map((f) => f.statement).join(" ");
	const tasks: string[] = [];
	await trial(a, "empty", async (prompt) => {
		const p = JSON.parse(prompt);
		tasks.push(p.task);
		if (p.task === "draft") return JSON.stringify({ text });
		if (p.task === "words")
			return JSON.stringify({
				entries: [
					"Fundbüro",
					"Ausweis",
					"Briefkasten",
					"Aufzug",
					"Rathaus",
				].map((surface) => ({
					surface,
					definition: "Test",
					examples: ["Ein Satz.", "Noch ein Satz."],
				})),
			});
		expect(
			p.facts.map((f: { statement: string }) => f.statement).join(" "),
		).toBe(text);
		expect(prompt).not.toContain("notizen");
		return "{}";
	});
	expect(tasks).toEqual(["draft", "words", "review"]);
});

import { fidelity } from "../src/lib/fidelity.ts";

test("anchored notes preserve places and allow equivalent negative forms", () => {
	for (const a of anchoredTrial) {
		const p = JSON.parse(draftPrompt(a));
		expect(p.version).toBe(9.6);
		expect(p.facts[0].officialNames.length).toBeGreaterThan(0);
		const text = a.facts.map((f) => f.statement).join(" ");
		expect(fidelity(text, a)).toEqual([]);
		expect(
			fidelity(text.replace(p.facts[0].officialNames[0], "Ort"), a).length,
		).toBeGreaterThan(0);
	}
	const a = anchoredTrial[0];
	const text = a.facts
		.map((f) => f.statement)
		.join(" ")
		.replace(
			"Dort kann man keine Sachen mehr abholen.",
			"Dort können keine Sachen mehr abgeholt werden.",
		)
		.replace("Ein Termin ist nicht nötig.", "Einen Termin braucht man nicht.");
	expect(fidelity(text, a)).toEqual([]);
	expect(
		fidelity(text.replace("keine Sachen mehr", "Sachen"), a).length,
	).toBeGreaterThan(0);
	expect(
		fidelity(text.replace("braucht man nicht", "braucht man"), a).length,
	).toBeGreaterThan(0);
});
test("anchored ferry distinguishes the earlier pedestrian boat from the planned ferry", () => {
	const a = anchoredTrial[2];
	const text = a.facts.map((f) => f.statement).join(" ");
	expect(
		fidelity(text.replace("ein Boot für Fußgänger", "eine Fähre"), a).length,
	).toBeGreaterThan(0);
});
test("accept German case endings only for the specified measurement and voluntary reports", () => {
	const a = anchoredTrial[3],
		b = anchoredTrial[4];
	const crop = a.facts
		.map((f) => f.statement)
		.join(" ")
		.replace("freiwillig gemeldet", "freiwillige Meldungen darüber gemacht");
	expect(fidelity(crop, a)).toEqual([]);
	expect(
		fidelity(crop.replace("freiwillige", "unfreiwillige"), a).length,
	).toBeGreaterThan(0);
	const repairs = b.facts
		.map((f) => f.statement)
		.join(" ")
		.replace("entfielen 240 auf Küchengeräte", "waren 240 an Küchengeräten");
	expect(fidelity(repairs, b)).toEqual([]);
	expect(
		fidelity(repairs.replace("Küchengeräten", "Fahrrädern"), b).length,
	).toBeGreaterThan(0);
});

test("measure eight-word matches against selected evidence without inflating repeated windows", () => {
	const a = notesTrial[0];
	const text = a.facts.map((f) => f.statement).join(" ");
	expect(wordOverlap(text.toUpperCase().replaceAll(".", "!"), a)).toEqual({
		matched: 59,
		total: 59,
	});
	expect(wordOverlap("Zu kurz.", a)).toEqual({ matched: 0, total: 0 });
	expect(
		wordOverlap(a.facts[0].statement, { ...a, factIds: ["f2"] }).matched,
	).toBe(0);
});
