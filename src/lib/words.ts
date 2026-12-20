import type { Level, Term } from "./content";
import { read, save } from "./preferences";
export type Word = Term & {
	title: string;
	path: string;
	level: Level;
	savedAt: number;
};
export function words(): Word[] {
	const data = read<unknown>("words", []);
	if (!Array.isArray(data)) return [];
	return data.filter(
		(w) =>
			w &&
			typeof w.lemma === "string" &&
			Array.isArray(w.examples) &&
			typeof w.path === "string" &&
			/^\/kurzblatt\/\d{4}\/\d\d\/\d\d\/[a-z0-9-]+\/$/.test(w.path),
	);
}
export function keep(word: Word) {
	save(
		"words",
		[word, ...words().filter((w) => w.senseId !== word.senseId)].sort(
			(a, b) => b.savedAt - a.savedAt,
		),
	);
}
export function remove(id: string) {
	save(
		"words",
		words().filter((w) => w.senseId !== id),
	);
}
