import type { Article } from "./content.ts";

type Evidence = Pick<Article, "facts" | "factIds"> &
	Partial<Pick<Article, "title" | "sources" | "date">>;
export function learningWords(a: Evidence) {
	return [
		...new Set(
			a.facts
				.filter((f) => a.factIds.includes(f.id))
				.flatMap((f) => f.learningWords ?? []),
		),
	];
}
export function wordIssues(a: Evidence, terms: { surface: string }[]) {
	return learningWords(a)
		.filter((w) => !terms.some((t) => t.surface === w))
		.map((w) => `Lernwort fehlt · ${w}`);
}
const undated =
	/\b(?:am|bis(?: zum)?)\s+(?:Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag)\b(?!,?\s+(?:(?:dem|den)\s+)?\d{1,2}\.)/iu;
export function missingDate(text: string) {
	// A recurring schedule has no single calendar date. Keep any other
	// weekday mention in the same document available for deadline checks.
	const recurring = /\bwerktags\s+von\s+Montag\s+bis\s+Freitag\b/giu;
	return undated.test(text.replace(recurring, " "));
}

// Treat editor-supplied strings literally, never as regular expressions.
function normalize(text: string) {
	return (
		" " +
		text
			.toLowerCase()
			.normalize("NFC")
			.replace(/[^\p{L}\p{M}\p{N}.,%‑-]+/gu, " ")
			.replace(/[.,](?!\d)/gu, " ")
			.replace(/\s+/gu, " ")
			.trim() +
		" "
	);
}
// Narrow release guard for reported results. Plans and forecasts can refer
// to future periods. The issue date is the editorial date in Berlin.
function periodIssues(a: Evidence, text: string) {
	if (!a.date) return [];
	const issues = new Set<string>();
	const selected = a.facts
		.filter((f) => a.factIds.includes(f.id) && f.certainty === "confirmed")
		.map((f) => f.statement);
	for (const value of [...selected, text]) {
		for (const sentence of value.split(/[!?]+\s+|\.(?!\s*Halbjahr)\s+/iu)) {
			if (
				!/\b(?:hat|haben|hatte|hatten|wurden?|waren?|betrug|meldete[n]?)\b/iu.test(
					sentence,
				) ||
				/\b(?:plant|planen|geplant|vorgesehen|angekündigt|beschlossen|vereinbart|soll|sollen|erwartet|voraussichtlich|prognostiziert|geschätzt)\b/iu.test(
					sentence,
				)
			)
				continue;
			for (const [, part, year] of sentence.matchAll(
				/\b(erste[sn]?|zweite[sn]?|[12]\.)\s+Halbjahr\s+(\d{4})\b/giu,
			)) {
				const end = year + (/^(?:erste|1)/iu.test(part) ? "-06-30" : "-12-31");
				if (end > a.date)
					issues.add(
						`Zeitraum prüfen · Das ${end.endsWith("06-30") ? "erste" : "zweite"} Halbjahr ${year} endet nach dem Ausgabedatum. Ergebnis mit der Quelle abgleichen.`,
					);
			}
		}
	}
	return [...issues];
}
export function evidenceIssues(a: Evidence, text = "") {
	const issues = periodIssues(a, text);
	if (
		missingDate(text) ||
		a.facts.some(
			(f) => f.core && a.factIds.includes(f.id) && missingDate(f.statement),
		)
	)
		issues.push(
			"Datum für Termin oder Frist in der Quelle bestätigen. Kein Datum aus dem Wochentag ableiten.",
		);

	for (const f of a.facts) {
		if (
			a.factIds.includes(f.id) &&
			f.headlineAnyOf &&
			!f.headlineAnyOf.some((h) =>
				normalize(a.title ?? "").includes(normalize(h)),
			)
		)
			issues.push(`Überschrift prüfen · ${f.headlineAnyOf.join(" / ")}`);
		if (!a.factIds.includes(f.id)) {
			if (f.core) issues.push(`Kernaussage ${f.id} fehlt in der Auswahl.`);
		}
	}
	for (const s of a.sources ?? []) {
		const url = new URL(s.url);
		const id = url.pathname.match(/\/pressemitteilung\.(\d+)\.php$/u)?.[1];
		if (
			id &&
			/(^|\.)berlin\.de$/u.test(url.hostname) &&
			s.attribution.match(/Pressemitteilung\s+(?:Nr\.?\s*)?(\d+)/iu)?.[1] === id
		)
			issues.push("Seitenkennung ist keine Nummer der Pressemitteilung.");
	}
	return issues;
}
export function fidelity(text: string, a: Evidence) {
	const issues = evidenceIssues(a, text);
	if (
		/\bE-?Mail\b/iu.test(text) &&
		/schreib|send|meld|schick|Hinweise/iu.test(text) &&
		!a.facts.some((f) => a.factIds.includes(f.id) && f.contact)
	)
		issues.push("Kontakt mit Empfänger, E-Mail und Hinweis ergänzen.");
	const sentences = text
		.split(
			/[!?]+\s+|\.(?!\s+(?:Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\b)\s+/u,
		)
		.map(normalize);
	for (const f of a.facts) {
		if (!a.factIds.includes(f.id)) continue;
		if (
			f.core &&
			/\bHochrechnung\b/iu.test(f.statement) &&
			!/\bHochrechnung\b/iu.test(text)
		)
			issues.push("Hochrechnung ausdrücklich kennzeichnen.");
		for (const name of f.officialNames ?? [])
			if (
				!new RegExp(
					`(?<![\\p{L}\\p{N}-])${RegExp.escape(name)}(?![\\p{L}\\p{N}-])`,
					"u",
				).test(text)
			)
				issues.push(`Amtlichen Namen beibehalten · ${name}`);
		for (const rule of f.constraints ?? []) {
			const subject = rule.subject;
			const scope = subject
				? sentences.filter((s) => s.includes(normalize(subject)))
				: sentences;
			const matches = (s: string) =>
				rule.anyOf.some((phrase) => s.includes(normalize(phrase)));
			if (
				!scope.length ||
				!(subject ? scope.every(matches) : scope.some(matches))
			) {
				const label = subject
					? `Bei „${subject}“ im selben Satz`
					: "Aussage fehlt";
				issues.push(`Beleg ${f.id} · ${label} · ${rule.anyOf.join(" / ")}`);
			}
		}
	}
	return issues;
}
