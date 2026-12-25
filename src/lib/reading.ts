export const base = "/kurzblatt/";
export const dayPath = (date: string) => base + date.replaceAll("-", "/") + "/";
export const articleLink = (path: string) => base + path;
export function monthDays(month: string) {
	const first = new Date(month + "-01T12:00Z");
	const last = new Date(first);
	last.setUTCMonth(first.getUTCMonth() + 1, 0);
	const days: (null | string)[] = Array((first.getUTCDay() + 6) % 7).fill(null);
	for (let i = 1; i <= last.getUTCDate(); i++)
		days.push(month + "-" + String(i).padStart(2, "0"));
	return days;
}
export function dateLabel(date: string, monthOnly = false) {
	return new Date(
		date + (monthOnly ? "-01" : "") + "T12:00Z",
	).toLocaleDateString("de-DE", {
		timeZone: "Europe/Berlin",
		month: "long",
		year: "numeric",
		...(monthOnly ? {} : { day: "numeric", weekday: "long" }),
	});
}

type LabelTerm = Pick<
	import("./content").Term,
	"lemma" | "senseId" | "definition" | "senseLabel"
>;
export function wordTitle(term: Pick<LabelTerm, "lemma" | "senseLabel">) {
	return term.senseLabel ? `${term.lemma} (${term.senseLabel})` : term.lemma;
}
export function termLabel(term: LabelTerm, terms: readonly LabelTerm[]) {
	if (term.senseLabel) return wordTitle(term);
	return terms.some(
		(other) => other.lemma === term.lemma && other.senseId !== term.senseId,
	)
		? `${term.lemma} · ${term.definition}`
		: term.lemma;
}
