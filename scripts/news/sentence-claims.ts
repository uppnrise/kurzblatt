import { figures } from "./model.ts";

// Gate for a claim-by-claim check: a model cites, for each draft sentence, one
// verbatim span of the notice. Offline we only test what can be tested: the
// span exists, and every figure and month of the sentence stands inside it.
// A figure that exists elsewhere in the notice does not count: invented
// combinations of true numbers are the failure this gate is for.
export type SentenceClaim = { sentence: string; span: string };

const squash = (text: string) =>
	text.normalize("NFC").replace(/\s+/gu, " ").trim().toLowerCase();
const months =
	/\b(?:Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\b/giu;
const monthsOf = (text: string) =>
	new Set((text.match(months) ?? []).map((m) => m.toLowerCase()));

// A date such as "10. Januar" holds a full stop that ends no sentence.
export function sentencesOf(text: string) {
	const out: string[] = [];
	for (const part of text
		.normalize("NFC")
		.trim()
		.split(/(?<=[.!?])\s+/u)
		.filter(Boolean)) {
		const last = out.at(-1);
		if (
			last &&
			/(?<![\d.,])\d{1,2}\.$/u.test(last) &&
			/^(?:\p{Ll}|Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)/u.test(
				part,
			)
		)
			out[out.length - 1] = `${last} ${part}`;
		else out.push(part);
	}
	return out;
}

export function claimGate(
	notice: string,
	draft: string,
	claims: SentenceClaim[],
) {
	const issues: string[] = [];
	const source = squash(notice);
	const sentences = sentencesOf(draft);
	const claimed = new Map(claims.map((c) => [squash(c.sentence), c]));
	const present = new Set(sentences.map(squash));
	for (const sentence of sentences) {
		const claim = claimed.get(squash(sentence));
		if (!claim) {
			issues.push(`Satz ohne Prüfung: „${sentence}“`);
			continue;
		}
		if (!claim.span.trim()) {
			issues.push(`Satz ohne Beleg: „${sentence}“`);
			continue;
		}
		if (!source.includes(squash(claim.span))) {
			issues.push(`Beleg fehlt: „${claim.span}“ steht nicht im Dokument`);
			continue;
		}
		const held = new Set(figures(claim.span));
		for (const value of new Set(figures(sentence)))
			if (!held.has(value))
				issues.push(
					`Zahl nicht im Beleg des Satzes · ${value} · „${sentence}“`,
				);
		const spanMonths = monthsOf(claim.span);
		for (const month of monthsOf(sentence))
			if (!spanMonths.has(month))
				issues.push(
					`Monat nicht im Beleg des Satzes · ${month} · „${sentence}“`,
				);
	}
	for (const c of claims)
		if (!present.has(squash(c.sentence)))
			issues.push(`Satz nicht im Entwurf: „${c.sentence}“`);
	return issues;
}
