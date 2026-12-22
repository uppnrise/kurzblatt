import {
	type Article,
	countWords,
	termOccurrence,
	wordLimits,
} from "../../src/lib/content.ts";
import { parseDraft } from "./model.ts";

type Story = Pick<Article, "level" | "facts" | "factIds">;
export function problems(
	text: string,
	a: Story,
	terms: Pick<Article["terms"][number], "surface" | "occurrence">[] = [],
) {
	const errors: string[] = [];
	if (
		!parseDraft(
			JSON.stringify({ text }),
			a.facts.filter((f) => a.factIds.includes(f.id)),
		)
	)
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
		/zusammenfassend lässt sich sagen|es bleibt abzuwarten|in der heutigen zeit|als ki-modell|hier ist (?:der|die) (?:text|meldung)|ein wichtiger meilenstein|bei anderen produkten war es anders/iu.test(
			text,
		)
	)
		errors.push("Floskel");
	for (const t of terms)
		if (!termOccurrence(text, t)) errors.push(`Wort fehlt: ${t.surface}`);
	return errors;
}

type Word = Pick<
	Article["terms"][number],
	"surface" | "definition" | "examples"
>;
export function vocabularyChecks(level: Story["level"], entries: Word[]) {
	const tips: string[] = [];
	const errors: string[] = [];
	for (const { surface, definition, examples } of entries) {
		const all = [definition, ...examples];
		if (
			all.some((s) =>
				/\b(?:situations|something|someone|which|where|happens|things|people|means)\b/iu.test(
					s,
				),
			)
		) {
			const message = `${surface} · Sprache prüfen. Nur Deutsch verwenden.`;
			tips.push(message);
			errors.push(message);
		}
		if (
			level === "A2" &&
			(countWords(definition) > 14 ||
				/\p{L}{16,}|Niederschlag|Wassertröpfchen|ersucht|optisches Instrument/iu.test(
					definition,
				))
		)
			tips.push(`${surface} · Für A2 mit vertrauten Wörtern erklären.`);
		for (const [i, sentence] of examples.entries()) {
			const label = `${surface} · Beispiel ${i + 1}`;
			if (
				/\b(?:muss|müssen|soll|sollen|kann|können|darf|dürfen)\b[^.!?]*?\p{L}+ieren\s+werden\b/iu.test(
					sentence,
				)
			) {
				const message = `${label} · Passiv prüfen. Vor „werden“ steht hier ein Partizip.`;
				tips.push(message);
				errors.push(message);
			}
			if (/\d/u.test(sentence))
				tips.push(`${label} · Zahlen belegen oder ein Alltagsbeispiel wählen.`);
			else if (
				/\b(?:in Deutschland|in der EU|laut (?:einer |der )?Studie|die Statistik zeigt, dass)\b/iu.test(
					sentence,
				)
			)
				tips.push(`${label} · Tatsachenbehauptung prüfen.`);
		}
	}
	return { tips, errors };
}

export function styleChecks(
	text: string,
	a: Story,
	terms: { surface: string }[],
) {
	const parts = text
		.trim()
		.replace(
			/(\d)\.(?=\s+(?:Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\b)/gu,
			"$1",
		)
		.split(/[.!?]+(?:\s+|$)/u)
		.filter((s) => countWords(s) > 0);
	const average = parts.length
		? Math.round((countWords(text) * 10) / parts.length) / 10
		: 0;
	const limit = { A2: 10, B1: 14, B2: 18 }[a.level];
	const tips: string[] = [];
	if (
		/\b(?:am|bis(?: zum)?)\s+(?:Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag)\b(?!,?\s+(?:(?:dem|den)\s+)?\d{1,2}\.)/iu.test(
			text,
		)
	)
		tips.push(
			"Datum für Termin oder Frist in der Quelle prüfen. Kein Datum aus dem Wochentag ableiten.",
		);
	if (
		/\n/u.test(text.trim()) &&
		!/\n\s*\n/u.test(text.trim()) &&
		text.trim().split(/\n/u).length >= 3
	)
		tips.push("Zusammengehörige Sätze zu Absätzen bündeln.");
	if (/(?<![\d.,])\d{5,}\b|\b1000 Milliarden\b/u.test(text))
		tips.push(
			"Tausender mit Punkten gliedern. Jahreszahlen unverändert lassen.",
		);
	if (/auf sich vereint|ohne feste Grenze/iu.test(text))
		tips.push("Anteile und Grenzen direkt benennen. Was gilt für wen?");

	if (
		/\bProzentpunkt/iu.test(text) &&
		!/(?:Abstand|Unterschied|Differenz) zwischen (?:zwei |den )?(?:Prozentwerten|Anteilen|Prozentsätzen)|Prozent minus|Prozent voneinander ab/iu.test(
			text,
		)
	)
		tips.push(
			"Prozentpunkte im Text erklären, etwa als Abstand zwischen zwei Prozentwerten.",
		);
	if (
		/\bBillion(?:en)?\b/u.test(text) &&
		!/(?:tausend|1\.?000) Milliarden|zwölf Nullen/iu.test(text)
	)
		tips.push("Größenordnung erklären. Eine Billion sind tausend Milliarden.");
	if (a.level === "A2" && /wer möchte, kann/iu.test(text))
		tips.push("Einen einfachen Hauptsatz verwenden.");
	if (a.level === "B1" && /(?:^|[.!?]\s+)Vergleicht man [^.!?]+,/u.test(text))
		tips.push("Die Werte direkt vergleichen oder mit „wenn“ beginnen.");
	if (average > limit)
		tips.push(
			`Sätze kürzen. Richtwert für ${a.level} sind im Mittel höchstens ${limit} Wörter.`,
		);
	if (
		parts.some(
			(s) =>
				(s.match(/\d+(?:[.,]\d+)?\s*(?:Prozent(?:punkte?)?|%)/gu)?.length ??
					0) > (a.level === "A2" ? 1 : 2),
		)
	)
		tips.push("Prozentangaben auf mehrere Sätze verteilen.");
	if (
		/Eurostat/u.test(text) &&
		!/Statistikamt|statistische[srn]? Amt/iu.test(text)
	)
		tips.push("Eurostat beim ersten Mal als Statistikamt der EU vorstellen.");
	if (
		a.facts.some(
			(f) => a.factIds.includes(f.id) && f.certainty === "estimated",
		) &&
		!/Schätzung|schätzt|geschätzt/iu.test(text)
	)
		tips.push(
			"Schätzung ausdrücklich kennzeichnen. Eine gerundete Zahl allein reicht nicht.",
		);
	if (/mögliche Motive/iu.test(text))
		tips.push("Motive prüfen. Wurden die Gründe tatsächlich genannt?");
	if (/Aufgaben/u.test(text) && /Tätigkeiten/u.test(text))
		tips.push(
			"Aufgaben und Tätigkeiten prüfen. Für dieselbe Sache einen Begriff wählen.",
		);
	if (/Zuwachs/u.test(text) && /Wachstum/u.test(text))
		tips.push(
			"Zuwachs und Wachstum einheitlich verwenden oder den Unterschied erklären.",
		);
	if (a.level === "A2" && /ab Hof|Betriebe|\bsank\b/u.test(text))
		tips.push(
			"Einfacher formulieren. Wer bekommt das Geld? Passt das Perfekt?",
		);
	if (a.level === "B1" && /lässt sich|\bbezog\b|Einfuhren/u.test(text))
		tips.push("Direkte Verben prüfen, etwa „kann man“ oder „importierte“.");
	if (
		a.level !== "A2" &&
		terms.filter((t) =>
			/^(Jahr|Monat|Prozent|Arbeit|Grund|Firmen|Ausland)$/iu.test(t.surface),
		).length >= 3
	)
		tips.push(
			"Lernwörter stärker am Thema ausrichten. Ein Verb oder eine Wendung ergänzen.",
		);
	return { sentences: parts.length, average, tips };
}
export function quality(text: string, a: Article) {
	const { sentences, average, tips } = styleChecks(text, a, a.terms);
	const warnings = problems(text, a, a.terms);
	return {
		sentences,
		average,
		tips,
		vocabulary: vocabularyChecks(a.level, a.terms).tips,
		score: warnings.length ? null : Math.max(0, 100 - 10 * tips.length),
	};
}
