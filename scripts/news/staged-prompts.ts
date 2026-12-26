import { wordLimits } from "../../src/lib/content.ts";
import type { ExtractedFact } from "./facts.ts";

// Prompts of the staged generator. German on purpose: the model writes German
// and answers in JSON. They hold no notice-specific hints.
export type Level = keyof typeof wordLimits;
export const MODALITIES =
	"confirmed | planned | estimated | restriction | exception | unchanged | caveat";

export function factsPrompt(notice: string) {
	return JSON.stringify({
		auftrag:
			"Zerlege das Dokument in einzelne Fakten. Antworte mit genau einem JSON-Objekt ohne Codeblock.",
		regeln: [
			"Jeder Fakt ist ein kurzer deutscher Satz in eigenen, einfachen Worten.",
			"span ist ein wörtlich kopierter Ausschnitt aus dem Dokument, der den Fakt belegt.",
			"Übernimm jede Zahl, jedes Datum, jeden Wochentag, jede Uhrzeit und jedes Einschränkungswort (zum Beispiel nur, ausschließlich, frühestens, spätestens, mindestens, höchstens, bereits, unverändert, vorläufig, voraussichtlich, geplant, soll).",
			"Nimm auch auf, was sich nicht ändert, Ausnahmen, Vorbehalte und Hinweise, wie Zahlen zu lesen sind.",
			"Keine Angabe, die nicht im Dokument steht.",
		],
		modality: MODALITIES,
		format: {
			facts: [
				{
					id: "f1",
					statement: "Satz",
					span: "Ausschnitt aus dem Dokument",
					modality: "confirmed",
				},
			],
		},
		dokument: notice,
	});
}
export function factsRepair(
	notice: string,
	previous: string,
	issues: string[],
) {
	return JSON.stringify({
		auftrag:
			"Verbessere die Faktenliste. Antworte mit genau einem JSON-Objekt ohne Codeblock, das alle Fakten enthält.",
		probleme: issues,
		regeln: [
			"span muss wörtlich im Dokument stehen.",
			"Fehlende Zahlen, Monate, Wochentage und Einschränkungswörter müssen in einem Fakt vorkommen.",
			"Keine Zahl, die nicht im Dokument steht.",
		],
		modality: MODALITIES,
		format: {
			facts: [
				{
					id: "f1",
					statement: "Satz",
					span: "Ausschnitt aus dem Dokument",
					modality: "confirmed",
				},
			],
		},
		bisherigeFakten: previous,
		dokument: notice,
	});
}
const factLines = (facts: ExtractedFact[]) =>
	facts.map((f) => `- [${f.modality}] ${f.statement}`).join("\n");
export function range(level: Level) {
	const [min, max] = wordLimits[level];
	return { min, max, target: Math.round((min + max) / 2) };
}
export function draftPrompt(level: Level, facts: ExtractedFact[]) {
	const { min, max, target } = range(level);
	return [
		`Schreibe eine kurze Nachricht für Deutschlernende, Niveau ${level}, nur aus diesen Fakten.`,
		`Umfang: ${min} bis ${max} Wörter, Ziel ${target}. Zwei oder drei Absätze, getrennt durch eine Leerzeile. Kein Titel.`,
		level === "A2"
			? "Kurze Hauptsätze, eine Idee pro Satz, geläufige Wörter."
			: "Klare Sätze. Verbinde zusammengehörige Angaben und erkläre schwierige Zusammenhänge.",
		"Behalte Einschränkungen, Unsicherheit und Vorbehalte mit ihren Wörtern (zum Beispiel nur, ab, bis, voraussichtlich, soll, bereits). Sage auch, was sich nicht ändert. Verwende alle Zahlen und Daten. Keine neuen Fakten, keine Wertung.",
		"Fakten (in Klammern die Art):",
		factLines(facts),
	].join("\n");
}
export function draftRepair(
	level: Level,
	facts: ExtractedFact[],
	previous: string,
	issues: string[],
) {
	const { min, max } = range(level);
	return [
		`Verbessere diese Nachricht für Deutschlernende, Niveau ${level}. Umfang ${min} bis ${max} Wörter, zwei oder drei Absätze, kein Titel.`,
		"Probleme:",
		...issues.map((i) => `- ${i}`),
		"Behalte alles, was richtig ist. Keine neuen Fakten.",
		"Fakten:",
		factLines(facts),
		"Bisheriger Text:",
		previous,
	].join("\n");
}
export function headlinePrompt(facts: ExtractedFact[], text: string) {
	return JSON.stringify({
		auftrag:
			"Schreibe zwei sachliche Überschriften für diese Nachricht. Antworte mit genau einem JSON-Objekt ohne Codeblock.",
		regeln: [
			"Höchstens 12 Wörter.",
			"Sie nennt, was geschieht, und die wichtigste Einschränkung oder Unsicherheit aus den Fakten.",
			"Keine Wertung und keine Übertreibung. Nichts, was nicht in den Fakten steht.",
		],
		format: { titles: ["Überschrift 1", "Überschrift 2"] },
		fakten: facts.map((f) => `[${f.modality}] ${f.statement}`),
		text,
	});
}
export function termsPrompt(level: Level, text: string, candidates: string[]) {
	const a2 = level === "A2";
	return JSON.stringify({
		auftrag:
			"Wähle Lernwörter aus der Kandidatenliste und erkläre sie. Antworte mit genau einem JSON-Objekt ohne Codeblock.",
		regeln: [
			"Wähle 5 bis 8 Wörter nur aus der Kandidatenliste. surface ist genau die Schreibweise aus der Liste.",
			`Erkläre die Bedeutung so, wie sie im Text gilt, in einem kurzen Satz${a2 ? " (höchstens 12 Wörter)" : ""}, ohne das Wort selbst zu wiederholen.`,
			"Schreibe zwei eigene Beispielsätze, die nicht im Text stehen. Jeder Satz endet mit einem Punkt.",
		],
		niveau: level,
		kandidaten: candidates,
		format: {
			terms: [
				{
					surface: "Wort",
					definition: "Bedeutung in diesem Text.",
					examples: ["Satz 1.", "Satz 2."],
				},
			],
		},
		text,
	});
}
export function termsRepair(
	level: Level,
	text: string,
	candidates: string[],
	previous: string,
	issues: string[],
) {
	return JSON.stringify({
		auftrag:
			"Verbessere die Lernwörter. Antworte mit genau einem JSON-Objekt ohne Codeblock, das alle Lernwörter enthält (5 bis 8).",
		probleme: issues,
		niveau: level,
		kandidaten: candidates,
		format: {
			terms: [
				{
					surface: "Wort",
					definition: "Bedeutung in diesem Text.",
					examples: ["Satz 1.", "Satz 2."],
				},
			],
		},
		bisherig: previous,
		text,
	});
}

export function claimPrompt(notice: string, sentences: string[]) {
	return JSON.stringify({
		auftrag:
			"Prüfe jeden Satz des Entwurfs gegen das Dokument. Antworte mit genau einem JSON-Objekt ohne Codeblock.",
		regeln: [
			"Gib für jeden Satz des Entwurfs genau einen Eintrag zurück, in derselben Reihenfolge.",
			"sentence ist der Satz des Entwurfs, Wort für Wort kopiert.",
			"span ist ein einziger zusammenhängender, wörtlich kopierter Ausschnitt aus dem Dokument, der alles belegt, was der Satz behauptet, auch jede Zahl, jedes Datum und jeden Monat.",
			"Wenn kein Ausschnitt den Satz belegt, schreibe für span einen leeren Text.",
			"Kombiniere keine Ausschnitte und lass nichts weg.",
		],
		format: {
			claims: [
				{ sentence: "Satz des Entwurfs", span: "Ausschnitt aus dem Dokument" },
			],
		},
		dokument: notice,
		entwurf: sentences,
	});
}
