import { wordLimits } from "../../src/lib/content.ts";

// Notices file: "## <Level> <title>" followed by the notice text. The id is
// the running number, so a file can be resumed and compared between runs.
export function parseNotices(markdown: string) {
	const parts = markdown.split(/^## /mu).slice(1);
	if (!parts.length) throw Error("Beleg fehlt: Keine Überschrift mit Niveau.");
	return parts.map((part, i) => {
		const [heading, ...rest] = part.trim().split("\n");
		const notice = rest.join("\n").trim();
		const level = heading.slice(0, 2);
		if (!(level in wordLimits))
			throw Error(
				`Niveau unbekannt: „${heading}“ beginnt nicht mit A2, B1 oder B2.`,
			);
		if (!notice) throw Error(`Beleg fehlt: „${heading}“ hat keinen Text.`);
		return {
			id: `n${i + 1}`,
			level: level as keyof typeof wordLimits,
			heading: heading.trim(),
			notice,
		};
	});
}
