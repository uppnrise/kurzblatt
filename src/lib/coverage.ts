import type { Article } from "./content.ts";

// Coverage hints: does the draft still carry what the selected evidence
// states? Anchors are derived from the evidence text itself, so no editor
// has to author a rule per story. Every result is a hint for the desk,
// never a release blocker. A hint says "look here", it does not prove an
// omission, because the draft may express an anchor in words we do not map.
type Evidence = Pick<Article, "facts" | "factIds"> &
	Partial<Pick<Article, "title">>;

const months = [
	"Januar",
	"Februar",
	"März",
	"April",
	"Mai",
	"Juni",
	"Juli",
	"August",
	"September",
	"Oktober",
	"November",
	"Dezember",
];
const weekdays = [
	"Montag",
	"Dienstag",
	"Mittwoch",
	"Donnerstag",
	"Freitag",
	"Samstag",
	"Sonntag",
];
const numberWords: Record<string, string> = {
	zwei: "2",
	drei: "3",
	vier: "4",
	fünf: "5",
	sechs: "6",
	sieben: "7",
	acht: "8",
	neun: "9",
	zehn: "10",
	elf: "11",
	zwölf: "12",
};
// Restrictive or hedging words in the evidence, and the wording a draft may
// use instead. The label is what the desk shows.
const cues: { label: string; source: RegExp; draft: RegExp }[] = [
	{
		label: "nur",
		source: /\b(?:ausschließlich|nur|allein|lediglich)\b/iu,
		draft: /\b(?:ausschließlich|nur|allein|lediglich|erst|einzig\w*)\b/iu,
	},
	{
		label: "frühestens",
		source: /\bfrühestens\b/iu,
		draft: /\b(?:frühestens|ab|erst)\b/iu,
	},
	{
		label: "spätestens",
		source: /\bspätestens\b/iu,
		draft: /\b(?:spätestens|bis)\b/iu,
	},
	{
		label: "mindestens",
		source: /\bmindestens\b/iu,
		draft:
			/\b(?:mindestens|oder mehr|und mehr|nicht weniger als|wenigstens)\b/iu,
	},
	{
		label: "höchstens",
		source: /\bhöchstens\b/iu,
		draft:
			/\b(?:höchstens|oder weniger|nicht mehr als|maximal|bis zu|längstens)\b/iu,
	},
	{
		label: "bereits",
		source: /\bbereits\b/iu,
		draft: /\b(?:bereits|schon|vorher|früher|zuvor)\b/iu,
	},
	{
		label: "unverändert",
		source: /\b(?:unverändert\w*|unberührt)\b/iu,
		draft:
			/\b(?:unverändert\w*|unberührt|gleich|ändert sich nicht|ändern sich nicht|bleibt|bleiben|wie bisher)\b/iu,
	},
	{
		label: "vorläufig",
		source: /\b(?:vorläufig\w*|voraussichtlich|vorübergehend\w*)\b/iu,
		draft:
			/\b(?:vorläufig\w*|voraussichtlich|vorübergehend\w*|zeitweise|zunächst|erst einmal|für kurze Zeit|vorerst|geplant|soll\w*|vorgesehen)\b/iu,
	},
];
// "ab 18 Uhr" includes 18 Uhr, "nach 18 Uhr" does not. A draft that swaps one
// for the other changes who is affected, so the desk asks for a look.
const timeValue = `\\d{1,2}(?:[.:]\\d{2})?\\s*Uhr|\\d{1,2}\\.\\s*(?:${months.join("|")})`;
const quantity = "\\d+(?:[.,]\\d+)?(?!\\d)";
const boundaries = [
	{ from: "ab", to: "nach", value: timeValue },
	{ from: "bis", to: "vor", value: timeValue },
	{ from: "mindestens", to: "(?:mehr als|über)", value: quantity },
	{ from: "höchstens", to: "(?:weniger als|unter)", value: quantity },
];
const endPoint =
	/(?<!\p{L})bis\s+(?:zum|zur)\s+\p{L}*(?:ende|abschluss|ablauf)(?!\p{L})/giu;
const hasEnd =
	/(?<!\p{L})(?:\p{L}*(?:ende|abschluss|ablauf)|endet|enden|endete|beendet)(?!\p{L})/iu;
const word = (w: string, text: string) =>
	new RegExp(`(?<!\\p{L})${w}(?!\\p{L})`, "u").test(text);
const norm = (text: string) =>
	text.normalize("NFC").replace(/\s+/gu, " ").trim();
const canonical = (n: string) => n.replace(/\.(?=\d{3}(?!\d))/gu, "");
function numbers(text: string, source: boolean) {
	// canonical value -> [written form, nearby evidence text]
	const found = new Map<string, [string, string]>();
	for (const m of text.matchAll(/\d{1,3}(?:\.\d{3})+(?!\d)|\d+(?:,\d+)?/gu)) {
		const value = canonical(m[0]);
		const after = text.slice(m.index + m[0].length);
		if (source) {
			// Years and ordinal period names ("3. Quartal") stay optional.
			if (
				/^\d{4}$/u.test(value) &&
				+value >= 1900 &&
				+value <= 2100 &&
				!/^\s*(?:Euro|Prozent|Personen|Menschen|Stück|Fälle|Anträge|Tonnen|Hektar|Kilometer|Meter|Tage|Stunden|Plätze|Wohnungen|Kinder|Becher)\b/u.test(
					after,
				)
			)
				continue;
			if (/^\.\s*(?:Halbjahr|Quartal)/iu.test(after)) continue;
		}
		found.set(value, [
			m[0],
			text.slice(Math.max(0, m.index - 20), m.index + 30),
		]);
	}
	if (!source)
		for (const m of text.toLowerCase().matchAll(/[\p{L}]+/gu))
			if (numberWords[m[0]]) found.set(numberWords[m[0]], [m[0], ""]);
	return found;
}
export function coverageIssues(text: string, a: Evidence) {
	const draft = norm(`${a.title ?? ""}\n${text}`);
	const evidence = a.facts
		.filter((f) => a.factIds.includes(f.id))
		.map((f) => norm(f.statement));
	const issues = new Set<string>();
	const have = numbers(draft, false);
	for (const statement of evidence) {
		for (const [value, [written, context]] of numbers(statement, true))
			if (!have.has(value))
				issues.add(`Zahl fehlt · ${written} (Beleg: „…${context.trim()}…“)`);
		for (const month of months)
			if (word(month, statement) && !word(month, draft))
				issues.add(`Monat fehlt · ${month}`);
		for (const day of weekdays)
			if (word(day, statement) && !word(day, draft))
				issues.add(`Wochentag fehlt · ${day}`);
		for (const cue of cues)
			if (cue.source.test(statement) && !cue.draft.test(draft))
				issues.add(`Einschränkung fehlt · ${cue.label}`);
		for (const b of boundaries)
			for (const m of statement.matchAll(
				new RegExp(`(?<!\\p{L})${b.from}\\s+(${b.value})`, "giu"),
			)) {
				const value = RegExp.escape(m[1]);
				const near = (lead: string) =>
					new RegExp(`(?<!\\p{L})${lead}\\s+${value}`, "iu").test(draft);
				if (near(b.to) && !near(b.from))
					issues.add(
						`Grenze prüfen · „${m[0]}“ steht im Beleg, im Entwurf steht die Grenze anders. Gehört der Wert dazu?`,
					);
			}
		for (const m of statement.matchAll(endPoint))
			if (!hasEnd.test(draft))
				issues.add(
					`Zeitbezug fehlt · ${m[0].replace(/^\p{Lu}/u, (c) => c.toLowerCase())}`,
				);
	}
	return [...issues];
}
// Headline hint. The cue list cannot show that a title is accurate. It only
// points at one common failure: a title that reports a result while the
// evidence describes a review or an open decision. Nominal headlines are
// ordinary in this project, so a missing verb is deliberately not flagged.
export function headlineHints(a: Evidence) {
	const title = norm(a.title ?? "");
	if (!title) return [];
	const selected = a.facts.filter((f) => a.factIds.includes(f.id));
	// Explicit editorial wording takes precedence over these heuristics.
	if (selected.some((f) => f.headlineAnyOf)) return [];
	const hints: string[] = [];
	if (
		selected.some((f) =>
			/\b(?:nicht gefasst|keine Entscheidung|noch nicht entschieden|Prüfung|Prüfbericht|prüfen|beauftragt)\b/iu.test(
				f.statement,
			),
		) &&
		!/\b(?:prüf\w*|plan\w*|geplant|soll\w*|will|wollen|erwägt\w*|vorschlag\w*|könnte\w*|möglich\w*|vorgesehen|beauftragt|noch nicht)\b/iu.test(
			title,
		)
	)
		hints.push(
			"Überschrift prüfen · Der Beleg beschreibt eine Prüfung oder offene Entscheidung. Wird das erkennbar?",
		);
	return hints;
}
