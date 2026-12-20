import { z } from "zod";
import {
	type Article,
	countWords,
	termOccurrence,
	wordLimits,
} from "../../src/lib/content.ts";
import { parseDraft } from "./model.ts";

type Story = Pick<Article, "level" | "id" | "facts" | "factIds">;
type RequiredWord = { surface: string; occurrence: number };
const style = {
	A2: "Kurze Hauptsätze, bekannte Verben, eine Information pro Satz. Nenne Zeiten ausdrücklich.",
	B1: "Verbinde zusammengehörige Aussagen mit einfachen Nebensätzen. Erkläre Fachwörter. Was ist noch offen?",
	B2: "Nutze abwechslungsreiche Satzformen. Erkläre belegte Zusammenhänge und Einschränkungen präzise.",
};
function evidence(a: Story) {
	return a.facts
		.filter((f) => a.factIds.includes(f.id))
		.map(({ statement, certainty, id }) => ({ id, statement, certainty }));
}
export function draftPrompt(
	a: Story,
	terms?: RequiredWord[],
	feedback?: string[],
) {
	const [min, max] = wordLimits[a.level];
	return JSON.stringify({
		version: 4,
		task: "draft",
		id: a.id,
		level: a.level,
		style: style[a.level],
		format: `Schreibe eine deutsche Meldung ohne Titel mit etwa ${(min + max) / 2} Wörtern (mindestens ${min}, höchstens ${max}). Gib nur den Artikel in zwei oder drei Absätzen aus. Beginne mit der konkreten Nachricht. Jeder Satz liefert eine neue Information. Behalte Namen, Zeitangaben, Zahlen, Einheiten, Verneinungen und Ausnahmen bei. Pläne bleiben offen, Schätzungen bleiben ungefähr. Keine erfundenen Gründe, Folgen, Wertungen, Werbung, Floskeln oder Schlussbilanz. Verwende klare, gleichbleibende Begriffe. Reichen die Fakten nicht aus, gib einen leeren Text zurück.`,
		facts: evidence(a),
		terms: terms?.map(({ surface, occurrence }) => ({ surface, occurrence })),
		words: terms
			? "Verwende jede Wortform mindestens so oft wie angegeben als ganzes Wort. Erfinde dafür keine Fakten."
			: undefined,
		feedback,
		aufbau: `Schreibe die Fakten in eigenen Worten als vollständige Sätze für Deutschlernende. Nutze alle Einzelheiten. ${{ A2: "Ziel sind 72 Wörter.", B1: "Ziel sind 105 Wörter.", B2: "Ziel sind 140 Wörter." }[a.level]}`,
	});
}
export function problems(text: string, a: Story, terms: RequiredWord[] = []) {
	const errors: string[] = [];
	if (!parseDraft(JSON.stringify({ text }), evidence(a)))
		errors.push("Fakten oder Format");
	const [min, max] = wordLimits[a.level],
		n = countWords(text);
	if (n < min || n > max)
		errors.push(`${n} Wörter, benötigt werden ${min} bis ${max}`);
	const sentences = text
		.toLowerCase()
		.split(/[.!?]+(?:\s+|$)/u)
		.map((s) => s.trim().replace(/\s+/gu, " "))
		.filter((s) => s.length > 8);
	if (new Set(sentences).size < sentences.length) errors.push("Wiederholung");
	if (
		/zusammenfassend lässt sich sagen|es bleibt abzuwarten|in der heutigen zeit|als ki-modell|hier ist (?:der|die) (?:text|meldung)|ein wichtiger meilenstein/iu.test(
			text,
		)
	)
		errors.push("Floskel");
	for (const t of terms)
		if (!termOccurrence(text, t)) errors.push(`Wort fehlt: ${t.surface}`);
	return errors;
}
const field = z
	.string()
	.trim()
	.min(1)
	.max(300)
	.regex(/^[^<>[\]{}`#*_\\/]+$/u);
const words = z.strictObject({
	entries: z
		.array(
			z.strictObject({
				surface: field,
				definition: field,
				examples: z.array(field).length(2),
			}),
		)
		.length(5),
});
const verdict = z.strictObject({
	facts: z.boolean(),
	level: z.boolean(),
	vocabulary: z.boolean(),
	issues: z.array(field),
});
function decode(raw: string) {
	try {
		return JSON.parse(raw);
	} catch {
		return null;
	}
}
export function glossary(raw: string, text: string) {
	const result = words.safeParse(decode(raw));
	if (!result.success) return null;
	const { entries } = result.data;
	if (
		new Set(entries.map((e) => e.surface.toLowerCase())).size !== 5 ||
		entries.some(
			(e) =>
				!termOccurrence(text, { surface: e.surface, occurrence: 1 }) ||
				e.examples[0] === e.examples[1],
		)
	)
		return null;
	return entries;
}
export function review(raw: string) {
	const r = verdict.safeParse(decode(raw));
	return (
		r.success &&
		r.data.facts &&
		r.data.level &&
		r.data.vocabulary &&
		!r.data.issues.length
	);
}
export function allocation(day: string, remaining: string, now: Date) {
	const n = Number(remaining);
	if (
		!/^\d{1,5}$/.test(remaining) ||
		day !== now.toISOString().slice(0, 10) ||
		!Number.isSafeInteger(n) ||
		n <= 0 ||
		n > 10000
	)
		throw Error("Budget");
	return Math.floor(n * 0.8);
}
export type Scenario = "empty" | "reuse" | "repair";
export async function trial(
	a: Article,
	scenario: Scenario,
	ask: (prompt: string) => Promise<string>,
) {
	const terms = scenario === "reuse" ? a.terms : undefined;
	let feedback: string[] | undefined;
	for (let attempt = 0; attempt < 2; attempt++) {
		const raw = await ask(draftPrompt(a, terms, feedback));
		const text = decode(raw)?.text;
		feedback =
			scenario === "repair" && !attempt
				? ["Simulierter Formatfehler"]
				: typeof text === "string" && Object.keys(decode(raw)).length === 1
					? problems(text, a, terms)
					: ["JSON-Format"];
		if (feedback.length) continue;
		const notes = terms
			? JSON.stringify({
					entries: terms.map(({ surface, definition, examples }) => ({
						surface,
						definition,
						examples,
					})),
				})
			: await ask(
					JSON.stringify({
						task: "words",
						level: a.level,
						text,
						format:
							"Wähle fünf verschiedene nützliche Lernwörter aus dem Text, keine Eigennamen. Gib für jedes Wort die exakte Wortform aus dem Text (surface), eine einfache deutsche Erklärung der Bedeutung im Satz (definition) und zwei verschiedene vollständige deutsche Beispielsätze (examples) an. Verwende das Wort in beiden Beispielen, einmal im passenden Themenbereich, einmal im Alltag. Keine neuen Aussagen über die Meldung. JSON mit entries.",
					}),
				);
		const entries = glossary(notes, text);
		if (!entries) return { status: "held", feedback: ["Wortschatz"] };
		const check = await ask(
			JSON.stringify({
				task: "review",
				level: a.level,
				style: style[a.level],
				facts: evidence(a),
				text,
				entries,
				format:
					"Prüfe unabhängig jeden Satz gegen die Fakten. Fehlen Kernangaben oder ändern sich Datum, Ort, Gültigkeit von Terminen, Bedingungen oder Gewissheit? Jede unbelegte Behauptung ergibt facts=false. Prüfe Grammatik, Wiederholungen und Sprachniveau (level), deutsche Erklärungen und beide Beispiele je Wort im richtigen Sinn (vocabulary). Gib für jedes Problem die betroffene Stelle mit Grund auf Deutsch in issues an, sonst eine leere Liste. Bewerte streng.",
			}),
		);
		return {
			status: review(check) ? "manual" : "held",
			text,
			entries,
			review: decode(check),
		};
	}
	return { status: "held", feedback };
}
