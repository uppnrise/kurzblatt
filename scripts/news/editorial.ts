import { z } from "zod";
import {
	type Article,
	countWords,
	termOccurrence,
	wordLimits,
} from "../../src/lib/content.ts";
import {
	evidenceIssues,
	learningWords,
	wordIssues,
} from "../../src/lib/fidelity.ts";
import { checks, problems } from "./quality.ts";

export { problems };

type Story = Pick<Article, "level" | "id" | "facts" | "factIds"> &
	Partial<Pick<Article, "title">> & {
		structured?: boolean;
		guided?: boolean;
		notes?: Record<string, string[]>;
		anchored?: boolean;
	};
type RequiredWord = { surface: string; occurrence: number };
export const promptVersion = 9.1;
const fidelityRules =
	"Prüfe bei „erstmals“ und „erste“ frühere Versuche. Beschreibe im Zweifel den belegten Ablauf. Nenne Beispiele für Sammelbegriffe, wenn belegt. Nenne Hochrechnungen ausdrücklich und erkläre ihre Grundlage. Übernimm officialNames wortgetreu. Ordne Besuchszeiten dem Datum im selben Satz zu. Nenne Zweck und Einschränkungen von Aufrufen. Kontaktdaten stehen separat. Erhalte alle Kernaussagen (core), Einschränkungen und wichtige Unsicherheiten. Übertrage Angaben zu einer Teilgruppe oder Zeitspanne nie auf das Ganze. Nenne bei Umfragen die Befragten. Erkläre, warum sich überlappende Anteile nicht addieren lassen, wenn belegt. Für jede Regel in constraints verwende eine Formulierung aus anyOf. Nenne subject, falls vorhanden, jeweils im selben Satz mit der Einschränkung.";
const clarity =
	"Verwende die vorgegebenen learningWords wörtlich. Erkläre zentrale Fachbegriffe gleich im Text, auch wenn sie im Wortschatz stehen. Zeige abstrakte Beziehungen an einem konkreten belegten Beispiel. Nenne bei Anteilen jeweils das Ganze. Trenne Einkommensarten und Empfänger. Erkläre Restanteile nur mit Beleg. Erkläre Prozentpunkte als Abstand zwischen zwei Prozentwerten und Billionen in Milliarden. Nutze nur geprüfte Rechnungen aus den Fakten. Lass entbehrliche, unerklärte Details weg.";
const style = {
	A2: "Ersetze lange Amtsbegriffe durch vertraute Wörter oder erläutere die ganze Wendung. Kurze Hauptsätze, bekannte Verben, eine Information pro Satz. Nutze vertraute Verben, das Perfekt oder geläufige Formen wie war. Erkläre neue Begriffe konkret. Nenne bei Veranstaltungen die einzelnen Zeiten, Grenzen pro Person und den Anmeldeweg, soweit belegt. Vermeide Ketten von Verboten und Konstruktionen wie „Wer möchte, kann“. Pro Satz höchstens eine Prozentangabe.",
	B1: "Verbinde zusammengehörige Aussagen mit einfachen Nebensätzen. Erkläre Fachwörter. Formuliere Vergleiche direkt ohne „Vergleicht man“. Erkläre bei unterschiedlichen Rangfolgen die Messgrößen. Erkläre, was die Zahlen messen und was offen bleibt.",
	B2: "Nutze abwechslungsreiche Satzformen. Erkläre belegte Zusammenhänge und Einschränkungen präzise. Nenne die untersuchte Gruppe und unterscheide genannte Gründe von Vermutungen.",
};
function evidence(a: Story) {
	return a.facts
		.filter((f) => a.factIds.includes(f.id))
		.map(
			({
				statement,
				certainty,
				id,
				core,
				constraints,
				officialNames,
				learningWords,
				contact,
			}) => ({
				officialNames,
				learningWords,
				kontaktVorhanden: !!contact,
				id,
				statement,
				certainty,
				core,
				constraints,
			}),
		);
}
type Revision = { entwurf: string; fehlendeWörter: number; aufgabe: string };
const structuredInstructions = {
	9.6: "Beginne mit Ort und Nachricht. Nenne Ort, learningWords und officialNames wörtlich. Bilde zu jedem Stichpunkt einen eigenen Satz. Verwende kurze aktive Sätze mit Punkt. Übernimm Datum und Uhrzeit, Anmeldung und Frist zusammen. Behalte jede Zahl mit Einheit und Zeitraum. Nenne alle Beispiele, Bedingungen und Ausnahmen. Beschreibe frühere Versuche mit dem damaligen Verkehrsmittel und der damaligen Zielgruppe. Bewahre Pläne und Schätzungen. Keine erfundenen Gründe, Wiederholungen oder Schlussbilanz.",
	9.5: "Formuliere aus den Stichpunkten vollständige, kurze Sätze. Jeder Punkt enthält wichtige Angaben. Verbinde die Sätze zu einem zusammenhängenden Bericht. Setze zwischen selbstständigen Aussagen einen Punkt. Behalte jede Zahl mit Einheit, Zeitraum und Bezugsgruppe bei. Unterscheide Pläne, Schätzungen und Ergebnisse. Bewahre Bedingungen und Ausnahmen. Ergänze keine Gründe, Zwecke oder Vermutungen. Verwende learningWords und officialNames wörtlich. Wiederhole keine Aussage.",
	9.4: "Schreibe pro Absatz mehrere kurze Sätze. Setze zwischen selbstständigen Aussagen einen Punkt. Ordne die Angaben für den Leser neu. Erhalte Termine, Zahlen, Einheiten, Einschränkungen, Beispiele und Ausnahmen. Nenne nur ausdrücklich belegte Unsicherheiten. Pläne bleiben Pläne, Hochrechnungen bleiben Schätzungen. Keine Vermutungen oder Ergänzungen. Verwende learningWords und officialNames wörtlich. Prüfe jede Angabe vor der Ausgabe.",
	9.3: "Gehe Block für Block vor. Erhalte Termine, Zahlen, Einheiten, Einschränkungen, Beispiele und Ausnahmen. Nenne ausdrücklich, was noch offen ist. Pläne bleiben Pläne, Hochrechnungen bleiben Schätzungen. Keine Vermutungen oder Ergänzungen. Verknüpfe nur Aussagen, die zusammengehören. Verwende learningWords und officialNames wörtlich. Für jede Regel in constraints verwende eine Formulierung aus anyOf und nenne subject, falls vorhanden, im selben Satz. Prüfe vor der Ausgabe, ob jeder Block vollständig ist.",
};
export function draftPrompt(
	a: Story,
	terms?: RequiredWord[],
	feedback?: string[],
	revision?: Revision,
) {
	const [min, max] = wordLimits[a.level];
	if (a.structured) {
		const version = a.anchored ? 9.6 : a.notes ? 9.5 : a.guided ? 9.4 : 9.3;
		return JSON.stringify({
			version,
			task: "draft",
			id: a.id,
			level: a.level,
			style: style[a.level],
			format: a.anchored
				? `Schreibe eine deutsche Meldung mit ${min} bis ${max} Wörtern. Nur Fließtext ohne Titel. Ziel sind ${{ A2: 9, B1: 10, B2: 11 }[a.level]} kurze Sätze in drei Absätzen. Trenne Absätze durch eine Leerzeile.`
				: `Schreibe eine deutsche Meldung mit ${min} bis ${max} Wörtern. Gib nur den Text aus. Jeder Faktenblock ergibt einen Absatz. Gib alle Angaben jedes Blocks in eigenen Worten wieder. Beginne mit der Nachricht. Trenne Absätze durch eine Leerzeile. Keine Überschrift, Blocknummern oder Schlussbilanz.`,
			facts: a.notes
				? evidence(a).map(
						({ id, certainty, officialNames, learningWords }) => ({
							id,
							certainty,
							officialNames,
							learningWords,
							notizen: a.notes?.[id],
						}),
					)
				: a.guided
					? evidence(a).map(({ constraints: _, ...fact }) => fact)
					: evidence(a),
			aufgabe: structuredInstructions[version],
			terms: terms?.map(({ surface, occurrence }) => ({ surface, occurrence })),
			feedback: a.guided
				? feedback?.map((note) =>
						note.replace(
							/^(Beleg [^ ]+) · .*$/u,
							"$1 vollständig und genau wiedergeben.",
						),
					)
				: feedback,
			revision,
		});
	}
	return JSON.stringify({
		version: promptVersion,
		task: "draft",
		id: a.id,
		level: a.level,
		style: style[a.level],
		quellentreue: fidelityRules,
		clarity,
		format: `Schreibe eine deutsche Meldung ohne Titel mit etwa ${(min + max) / 2} Wörtern (mindestens ${min}, höchstens ${max}). Gib nur den Artikel in zwei oder drei Absätzen aus. Trenne Absätze durch eine Leerzeile. Bündele zusammengehörige Sätze. Beginne mit der konkreten Nachricht. Übernimm belegte Termine und Fristen mit Datum. Leite kein Datum aus einem Wochentag ab. Jeder Satz liefert eine neue Information. Behalte Namen, Zeitangaben, Zahlen, Einheiten, Verneinungen und Ausnahmen bei. Pläne bleiben offen, Schätzungen bleiben ungefähr. Keine erfundenen Gründe, Folgen, Wertungen, Werbung, Floskeln oder Schlussbilanz. Verwende klare, gleichbleibende Begriffe. Reichen die Fakten nicht aus, gib einen leeren Text zurück.`,
		statistics:
			"Nenne bei Vergleichen beide Gruppen und mache deutlich, in welchem Punkt sie sich unterscheiden. Nenne Bezugsgruppe, Einheit und Vergleichszeitraum. Trenne Wert und Menge, Durchschnitt und Summe sowie Schätzung und Ergebnis. Stelle Institutionen kurz vor, wenn ihre Funktion belegt ist. Verwende pro Begriff eine Bezeichnung. Verteile Zahlen auf kurze Sätze. Nutze Tausenderpunkte bei Mengen, lasse Jahreszahlen unverändert. Nenne Anteile direkt. Vermeide „auf sich vereint“ und künstliche Gegensatzpaare. Mache belegte Gegensätze mit passenden Bindewörtern deutlich. Vermeide rhetorische Fragen. Erkläre eine Größenordnung einmal, etwa mit „entspricht“.",
		facts: evidence(a),
		terms: terms?.map(({ surface, occurrence }) => ({ surface, occurrence })),
		words: terms
			? "Verwende jede Wortform mindestens so oft wie angegeben als ganzes Wort. Erfinde dafür keine Fakten."
			: undefined,
		feedback,
		aufbau: `Schreibe die Fakten in eigenen Worten als vollständige Sätze für Deutschlernende. Wähle die wichtigsten belegten Details. ${{ A2: "Ziel sind 72 Wörter.", B1: "Ziel sind 105 Wörter.", B2: "Ziel sind 140 Wörter." }[a.level]}`,
		revision,
	});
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
		.min(5)
		.max(7),
});
const verdict = z.strictObject({
	source: z.boolean(),
	language: z.boolean(),
	teaching: z.boolean(),
	issues: z.array(field),
});
function decode(raw: string) {
	try {
		return JSON.parse(raw);
	} catch {
		return null;
	}
}
export function glossary(raw: string, text: string, required: string[] = []) {
	const result = words.safeParse(decode(raw));
	if (!result.success) return null;
	const selected: typeof result.data.entries = [];
	const seen = new Set<string>();
	for (const entry of result.data.entries.sort(
		(a, b) =>
			Number(required.includes(b.surface)) -
			Number(required.includes(a.surface)),
	)) {
		const key = entry.surface.toLowerCase();
		if (
			seen.has(key) ||
			entry.examples[0] === entry.examples[1] ||
			!termOccurrence(text, { surface: entry.surface, occurrence: 1 })
		)
			continue;
		seen.add(key);
		selected.push(entry);
		if (selected.length === 5) return selected;
	}
	return null;
}
export function review(raw: string) {
	const r = verdict.safeParse(decode(raw));
	return (
		r.success &&
		r.data.source &&
		r.data.language &&
		r.data.teaching &&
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
	a: Story & Pick<Article, "terms">,
	scenario: Scenario,
	ask: (prompt: string) => Promise<string>,
) {
	const blocked = evidenceIssues(a);
	if (
		a.notes &&
		a.factIds.some(
			(id) => !a.notes?.[id]?.length || a.notes[id].some((s) => !s.trim()),
		)
	)
		blocked.push("Notizen für ausgewählte Belege fehlen.");
	const required = learningWords(a);
	if (required.length > 5)
		blocked.push("Höchstens fünf Pflichtwörter im Modellversuch.");
	if (blocked.length) return { status: "held", feedback: blocked };
	const terms = scenario === "reuse" ? a.terms : undefined;
	let feedback: string[] | undefined;
	let revision: Revision | undefined;
	for (let attempt = 0; attempt < 2; attempt++) {
		const raw = await ask(draftPrompt(a, terms, feedback, revision));
		const text = decode(raw)?.text;
		feedback =
			scenario === "repair" && !attempt
				? ["Simulierter Formatfehler"]
				: typeof text === "string" && Object.keys(decode(raw)).length === 1
					? problems(text, a, terms)
					: ["JSON-Format"];
		if (!terms && typeof text === "string") {
			for (const surface of required)
				if (!termOccurrence(text, { surface, occurrence: 1 }))
					feedback.push(`Lernwort fehlt · ${surface}`);
		}
		if (feedback.length) {
			if (
				!attempt &&
				typeof text === "string" &&
				feedback.length === 1 &&
				scenario !== "repair" &&
				Object.keys(decode(raw)).length === 1 &&
				Buffer.byteLength(text) < 1600
			) {
				const missing = wordLimits[a.level][0] - countWords(text);
				if (missing > 0)
					revision = {
						entwurf: text,
						fehlendeWörter: missing,
						aufgabe: `Ergänze mindestens ${missing} und höchstens ${wordLimits[a.level][1] - countWords(text)} Wörter. Schreibe dafür etwa ${Math.ceil(missing / 9)} weitere kurze Sätze zu bisher ausgelassenen Fakten. Prüfe jede Aussage erneut. Der Entwurf ist keine Quelle. Keine Wiederholungen, auch keine sinngleichen Sätze. Gib die vollständige überarbeitete Meldung aus.`,
					};
			}
			continue;
		}
		return finishArticle(a, text, ask, terms);
	}
	return { status: "held", feedback };
}

export async function finishArticle(
	a: Story,
	text: string,
	ask: (prompt: string) => Promise<string>,
	terms?: Article["terms"],
) {
	const required = learningWords(a);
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
					pflicht: required,
					level: a.level,
					text,
					format:
						"Kopiere für surface sieben verschiedene nützliche Wörter buchstabengetreu aus dem Text. Bewahre Großschreibung und Endungen. Steht dort „spielt“, ist nur „spielt“ zulässig, nie „spielen“. Beginne mit allen Wörtern aus pflicht, zentralen Titelbegriffen, Maßeinheiten und Fachwörtern. Beachte Singular und Plural der Wortform. Keine Eigennamen. Bevorzuge schwierige Schlüsselbegriffe und wiederverwendbare Verben und Wendungen. Erkläre Fachwörter ohne weitere unklare Fachwörter. Vermeide auf B1 und B2 allgemeine Wörter wie Jahr oder Prozent, wenn lehrreichere Wörter vorkommen. Gib für jedes Wort die exakte Wortform aus dem Text (surface), eine einfache deutsche Erklärung der Bedeutung im Satz (definition) und zwei verschiedene vollständige deutsche Beispielsätze (examples) an. Verwende das Wort in beiden Beispielen, einmal im passenden Themenbereich, einmal im Alltag. Nur Deutsch. Die Erklärung soll leichter sein als das Lernwort. Schreibe eigene Beispiele ohne Sätze aus der Meldung. Auf A2 höchstens zwölf Wörter pro Beispiel. Bevorzuge Präsens oder Perfekt und variiere den Satzbau. Vermeide Serien mit „um … zu“. Nutze natürliche Alltagssituationen ohne Statistiken, erfundene Tatsachen oder Zahlen. Prüfe Passiv und Partizip. Keine neuen Aussagen über die Meldung. JSON mit entries.",
				}),
			);
	const entries = glossary(notes, text, required);
	if (!entries) return { status: "held", feedback: ["Wortschatz"] };
	const missingWords = wordIssues(a, entries);
	if (missingWords.length) return { status: "held", feedback: missingWords };
	const report = checks(text, a, entries);
	const check = await ask(
		JSON.stringify({
			task: "review",
			title: a.title,
			didaktik: report.teaching,
			sprache: report.language,
			level: a.level,
			style: style[a.level],
			quellentreue: a.structured
				? "Prüfe alle Blöcke einschließlich Bedingungen, Ausnahmen und Beispielen. Prüfe jede Worterklärung im Satzkontext."
				: fidelityRules,
			clarity,
			facts: evidence(a),
			text,
			entries,
			format:
				"Bewerte drei Bereiche getrennt. source (Quellentreue): Übertreibt die Überschrift eine geringe Änderung? Sind Schätzgrundlage, amtliche Namen, Handlungsanweisungen und der Zweck der Meldung klar? Vergleiche jeden Satz mit den ausgewählten Belegen. Fehlen Kernaussagen, Vergleichsgruppen, Bedingungen, Daten, Fristen, Ausnahmen oder Grenzen der Aussage? Bleiben beide Seiten jedes Vergleichs und die jeweilige Messgröße eindeutig? Prüfe jede Zahl samt Bezugsgröße. Erfundenes oder Verallgemeinerungen ergeben false. language (Sprachqualität): Prüfe Grammatik, Satzbau, natürliche Übergänge, Wiederholungen und Niveau. teaching (didaktische Qualität): Sind Schlüsselbegriffe, Überschneidungen und Vergleiche verständlich? Prüfe pro Wort Bedeutung und beide Beispiele auf einfaches Deutsch, richtige Verbformen und unbelegte Behauptungen. Nenne in issues für jeden Fehler Bereich, Textstelle und Grund auf Deutsch. Sonst leere Liste.",
		}),
	);
	return {
		status: review(check) && !report.errors.length ? "manual" : "held",
		text,
		entries,
		review: decode(check),
		diagnostics: {
			source: report.source,
			language: report.language,
			teaching: report.teaching,
		},
	};
}
