import {
	type Article,
	countWords,
	entryFormatIssues,
	termOccurrence,
	wordLimits,
} from "../../src/lib/content.ts";
import { coverageIssues, headlineHints } from "../../src/lib/coverage.ts";
import { fidelity, wordIssues } from "../../src/lib/fidelity.ts";
import { parseDraft } from "./model.ts";

type Story = Pick<Article, "level" | "facts" | "factIds"> &
	Partial<Pick<Article, "title" | "date">>;
export function problems(
	text: string,
	a: Story,
	terms?: Pick<Article["terms"][number], "surface" | "occurrence">[],
) {
	const errors = fidelity(text, a);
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
	if (terms) errors.push(...wordIssues(a, terms));
	for (const t of terms ?? [])
		if (!termOccurrence(text, t)) errors.push(`Wort fehlt: ${t.surface}`);
	return errors;
}

type Word = Pick<
	Article["terms"][number],
	"surface" | "definition" | "examples"
>;
// An invented figure in a learner example ("um 7 Uhr") is harmless; a figure
// copied from the story makes the example read like a second claim.
const numbers = (text: string) =>
	text.match(/(?<![\d.,])\d+(?:[.,]\d+)*(?![\d]|[.,]\d)/gu) ?? [];
function repeatsStoryNumber(sentence: string, body: string) {
	const story = new Set(numbers(body));
	return numbers(sentence).some((n) => story.has(n));
}
export function vocabularyChecks(
	level: Story["level"],
	entries: Word[],
	body = "",
) {
	const tips: string[] = [];
	const errors: string[] = [];
	const seenExamples = new Map<string, string>();
	const articleSentences = new Set(
		body
			.normalize("NFC")
			.trim()
			.replace(/\s+/gu, " ")
			.split(/(?<=[.!?])\s+/u),
	);
	let purpose = 0;
	for (const { surface, definition, examples } of entries) {
		const all = [definition, ...examples];
		// The opening words ("Der Median ist ...", "Im Bürgerbüro bekommen ...")
		// only name the word; a repeat after them leaves the reader without help.
		const word = RegExp.escape(surface);
		const rest = definition.trim().split(/\s+/u).slice(3).join(" ");
		if (
			new RegExp(`(?<![\\p{L}\\p{M}-])${word}(?![\\p{L}\\p{M}-])`, "iu").test(
				rest,
			)
		)
			tips.push(
				`${surface} · Erklärung prüfen. Kommt sie ohne das Lernwort aus?`,
			);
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
		for (const issue of entryFormatIssues(definition, examples)) {
			const message = `${surface} · ${issue}`;
			tips.push(message);
			errors.push(message);
		}
		for (const [i, sentence] of examples.entries()) {
			const label = `${surface} · Beispiel ${i + 1}`;
			const key = sentence.normalize("NFC").trim().replace(/\s+/gu, " ");
			if (articleSentences.has(key))
				tips.push(
					`${label} · Satz aus der Meldung. Ein eigenes Beispiel schreiben.`,
				);
			if (level === "A2") {
				if (/,\s*um\b.*\bzu\s+\p{L}+/iu.test(key)) purpose++;
				if (
					/\b(?:kneteten?|trug(?:en)?|brachte[n]?|nahm(?:en)?|zeigte[n]?)\b/iu.test(
						key,
					)
				)
					tips.push(
						`${label} · Präteritum prüfen. Passt Präsens oder Perfekt?`,
					);
			}
			const first = seenExamples.get(key);
			if (first)
				tips.push(
					`${label} · Derselbe Satz steht schon bei „${first}“. Ein anderes Beispiel wählen.`,
				);
			else seenExamples.set(key, surface);
			if (level === "A2" && countWords(sentence) > 12)
				tips.push(`${label} · Für A2 kürzen. Mehr als zwölf Wörter.`);
			if (
				/\b(?:muss|müssen|soll|sollen|kann|können|darf|dürfen)\b[^.!?]*?\p{L}+ieren\s+werden\b/iu.test(
					sentence,
				)
			) {
				const message = `${label} · Passiv prüfen. Vor „werden“ steht hier ein Partizip.`;
				tips.push(message);
				errors.push(message);
			}
			if (repeatsStoryNumber(sentence, body))
				tips.push(
					`${label} · Zahl aus der Meldung. Ein eigenes Alltagsbeispiel wählen.`,
				);
			else if (
				/\b(?:in Deutschland|in der EU|laut (?:einer |der )?Studie|die Statistik zeigt, dass)\b/iu.test(
					sentence,
				)
			)
				tips.push(`${label} · Tatsachenbehauptung prüfen.`);
		}
	}
	if (purpose >= 3)
		tips.push(
			"A2 · Häufiges „um … zu“. Kürzere Hauptsätze für die Beispiele wählen.",
		);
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
	const language: string[] = [];
	const teaching: string[] = [];
	if (a.level === "A2") {
		const covered = new Set(
			terms.flatMap((t) => t.surface.match(/\p{L}+/gu) ?? []),
		);
		for (const word of new Set(text.match(/\p{L}{16,}/gu) ?? [])) {
			if (!covered.has(word))
				teaching.push(
					`„${word}“ prüfen. Einfacher ausdrücken oder als Lernwort erklären.`,
				);
		}
	}
	if (
		/\n/u.test(text.trim()) &&
		!/\n\s*\n/u.test(text.trim()) &&
		text.trim().split(/\n/u).length >= 3
	)
		language.push("Zusammengehörige Sätze zu Absätzen bündeln.");
	if (/(?<![\d.,])\d{5,}\b|\b1000 Milliarden\b/u.test(text))
		language.push(
			"Tausender mit Punkten gliedern. Jahreszahlen unverändert lassen.",
		);
	if (/auf sich vereint|ohne feste Grenze/iu.test(text))
		language.push("Anteile und Grenzen direkt benennen. Was gilt für wen?");

	if (
		/\bProzentpunkt/iu.test(text) &&
		!/(?:Abstand|Unterschied|Differenz) zwischen (?:zwei |den )?(?:Prozentwerten|Anteilen|Prozentsätzen)|Prozent minus|Prozent voneinander ab/iu.test(
			text,
		)
	)
		teaching.push(
			"Prozentpunkte im Text erklären, etwa als Abstand zwischen zwei Prozentwerten.",
		);
	if (
		/\bBillion(?:en)?\b/u.test(text) &&
		!/(?:tausend|1\.?000) Milliarden|zwölf Nullen/iu.test(text)
	)
		teaching.push(
			"Größenordnung erklären. Eine Billion entspricht 1.000 Milliarden.",
		);
	if (a.level === "A2" && /wer möchte, kann/iu.test(text))
		language.push("Einen einfachen Hauptsatz verwenden.");
	if (a.level === "B1" && /(?:^|[.!?]\s+)Vergleicht man [^.!?]+,/u.test(text))
		language.push("Die Werte direkt vergleichen oder mit „wenn“ beginnen.");
	if (average > limit)
		language.push(
			`Sätze kürzen. Richtwert für ${a.level} sind im Mittel höchstens ${limit} Wörter.`,
		);
	if (
		parts.some(
			(s) =>
				(s.match(/\d+(?:[.,]\d+)?\s*(?:Prozent(?:punkte?)?|%)/gu)?.length ??
					0) > (a.level === "A2" ? 1 : 2),
		)
	)
		language.push("Prozentangaben auf mehrere Sätze verteilen.");
	if (
		/Eurostat/u.test(text) &&
		!/Statistikamt|statistische[srn]? Amt/iu.test(text)
	)
		teaching.push(
			"Eurostat beim ersten Mal als Statistikamt der EU vorstellen.",
		);
	if (
		a.facts.some(
			(f) => a.factIds.includes(f.id) && f.certainty === "estimated",
		) &&
		!/Schätzung|schätzt|geschätzt|Hochrechnung/iu.test(text)
	)
		language.push(
			"Schätzung ausdrücklich kennzeichnen. Eine gerundete Zahl allein reicht nicht.",
		);
	if (/mögliche Motive/iu.test(text))
		language.push("Motive prüfen. Wurden die Gründe tatsächlich genannt?");
	if (/Aufgaben/u.test(text) && /Tätigkeiten/u.test(text))
		language.push(
			"Aufgaben und Tätigkeiten prüfen. Für dieselbe Sache einen Begriff wählen.",
		);
	if (/Zuwachs/u.test(text) && /Wachstum/u.test(text))
		language.push(
			"Zuwachs und Wachstum einheitlich verwenden oder den Unterschied erklären.",
		);
	if (a.level === "A2" && /ab Hof|Betriebe|\bsank\b/u.test(text))
		language.push(
			"Einfacher formulieren. Wer bekommt das Geld? Passt das Perfekt?",
		);
	if (a.level === "B1" && /lässt sich|\bbezog\b|Einfuhren/u.test(text))
		language.push("Direkte Verben prüfen, etwa „kann man“ oder „importierte“.");
	if (
		a.level !== "A2" &&
		terms.filter((t) =>
			/^(Jahr|Monat|Prozent|Arbeit|Grund|Firmen|Ausland)$/iu.test(t.surface),
		).length >= 3
	)
		teaching.push(
			"Lernwörter stärker am Thema ausrichten. Ein Verb oder eine Wendung ergänzen.",
		);
	return { sentences: parts.length, average, language, teaching };
}
// A repeated value may be valid. Ask the editor to verify its period.
function previousYearHints(text: string, a: Story) {
	const period = /\b(?:Vorjahr|(?:letzten|vergangenen) Jahr)\b/iu;
	function measurements(value: string) {
		const rows = new Map<string, boolean[]>();
		for (const sentence of value.split(/[.!?]+(?:\s+|$)/u)) {
			const amounts =
				sentence.match(
					/(?<![\d.,])\d+(?:[.,]\d+)*\s+(?:Tonnen|Hektar|Prozent|Euro|Kilometer|Meter)\b/gu,
				) ?? [];
			for (const amount of amounts) {
				const key = amount.replace(/\s+/gu, " ");
				const matches = rows.get(key) ?? [];
				matches.push(period.test(sentence));
				rows.set(key, matches);
			}
		}
		return rows;
	}
	const source = measurements(
		a.facts
			.filter((f) => a.factIds.includes(f.id))
			.map((f) => f.statement)
			.join("\n"),
	);
	const tips: string[] = [];
	for (const [amount, uses] of measurements(text)) {
		const evidence = source.get(amount);
		if (evidence?.length === 1 && evidence[0] && (uses.length > 1 || !uses[0]))
			tips.push(
				`Zeitbezug prüfen · ${amount} steht in der Quelle beim Vorjahr. Passt der Zeitraum an jeder Stelle?`,
			);
	}
	return tips;
}
export function checks(text: string, a: Story, terms: Word[]) {
	const style = styleChecks(text, a, terms);
	const vocabulary = vocabularyChecks(a.level, terms, text);
	const { language } = style;
	const source = [
		...fidelity(text, a),
		...previousYearHints(text, a),
		...coverageIssues(text, a),
		...headlineHints(a),
	];
	const lead = a.facts.find((f) => f.core && a.factIds.includes(f.id));
	if (a.title && lead && !lead.headlineAnyOf) {
		if (
			lead.certainty === "planned" &&
			!/\b(?:plan(?:t|en|ung)?|geplant|soll(?:en)?|will|wollen|vorgesehen|möchte[n]?|vorschlag)\b/iu.test(
				a.title,
			)
		)
			source.push("Überschrift prüfen · Wird der Plan als solcher erkennbar?");
		if (
			lead.certainty === "estimated" &&
			!/\b(?:rund|etwa|geschätzt|schätzt|erwartet|erwarten|prognose|dürfte[n]?|voraussichtlich|vorläufig|hochrechnung)\b/iu.test(
				a.title,
			)
		)
			source.push("Überschrift prüfen · Ist die Schätzung erkennbar?");
	}
	const wording = (value: string) =>
		value
			.normalize("NFC")
			.toLowerCase()
			.match(/[\p{L}\p{N}]+/gu)
			?.join(" ");
	const packet = a.facts
		.filter((f) => a.factIds.includes(f.id))
		.map((f) => f.statement)
		.join(" ");
	const original = wording(packet);
	if (original && original === wording(text))
		source.push(
			"Wortlaut entspricht vollständig den ausgewählten Belegen. Eigenständige Formulierung prüfen.",
		);
	if (
		/\bkann\b[^.!?]*\bmöglicherweise\b|\bzählt die Zahl\b|\bvon Bahnhof\b|\babgeschlossene Reparaturen durchgeführt\b/iu.test(
			text,
		)
	)
		language.push(
			"Satzbau und Wiederholungen prüfen. Direkte Verben und passende Artikel verwenden.",
		);
	if (text.includes("?"))
		language.push(
			"Rhetorische Frage prüfen. Die Aussage möglichst direkt formulieren.",
		);
	const contrasts = (value: string) =>
		value.match(
			/\b(?:aber|jedoch|hingegen|dagegen|während|trotzdem|dennoch)\b/giu,
		)?.length ?? 0;
	const expected = a.facts
		.filter((f) => a.factIds.includes(f.id) && f.core)
		.reduce((n, f) => n + contrasts(f.statement), 0);
	if (contrasts(text) < expected)
		language.push("Gegensatz im Beleg prüfen. Passt „aber“ oder „hingegen“?");
	const missing = wordIssues(a, terms);
	const teaching = [...style.teaching, ...vocabulary.tips, ...missing];
	if (/eine Billion sind/iu.test(text))
		teaching.push(
			"Als Lernformulierung bietet sich „Eine Billion entspricht …“ an.",
		);
	return {
		...style,
		source,
		tips: [...source, ...language, ...style.teaching],
		language,
		teaching,
		vocabulary: vocabulary.tips,
		errors: [...vocabulary.errors, ...missing],
	};
}
export function quality(text: string, a: Article) {
	const report = checks(text, a, a.terms);
	const warnings = problems(text, a, a.terms);
	return {
		...report,
		automatic:
			warnings.length || report.errors.length
				? "blocked"
				: report.tips.length || report.teaching.length
					? "hints"
					: "passed",
	};
}
