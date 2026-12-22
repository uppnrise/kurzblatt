import type { Article } from "./content.ts";

type Evidence = Pick<Article, "facts" | "factIds">;
const undated =
	/\b(?:am|bis(?: zum)?)\s+(?:Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag)\b(?!,?\s+(?:(?:dem|den)\s+)?\d{1,2}\.)/iu;
export function missingDate(text: string) {
	return undated.test(text);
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
export function evidenceIssues(a: Evidence, text = "") {
	const issues: string[] = [];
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
		if (!a.factIds.includes(f.id)) {
			if (f.core) issues.push(`Kernaussage ${f.id} fehlt in der Auswahl.`);
		}
	}
	return issues;
}
export function fidelity(text: string, a: Evidence) {
	const issues = evidenceIssues(a, text);
	const sentences = text
		.split(
			/[!?]+\s+|\.(?!\s+(?:Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\b)\s+/u,
		)
		.map(normalize);
	for (const f of a.facts) {
		if (!a.factIds.includes(f.id)) continue;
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
