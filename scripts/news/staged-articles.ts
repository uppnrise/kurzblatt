import type { Article } from "../../src/lib/content.ts";
import type { StagedResult } from "./staged.ts";

// A staged draft as the desk reads it: the notice is the one core fact, so
// the editor sees the evidence next to the text. The model's own fact list
// and the claim check stay on the side (generator) and never count as review.
export function deskArticle(
	r: StagedResult,
	o: { id: string; notice: string; heading: string; date: string },
) {
	const article = {
		id: `g-${o.id}`,
		level: r.level,
		date: o.date,
		slug: o.id,
		title: r.title,
		text: r.text,
		terms: r.terms.map((t) => ({
			...t,
			occurrence: 1,
			forms: "Wortform im Text",
		})),
		sources: [],
		factIds: ["f1"],
		facts: [
			{
				id: "f1",
				statement: o.notice,
				locator: `Bekanntmachung · ${o.heading}`,
				core: true,
				certainty: "confirmed",
			},
		],
		generator: {
			status: r.status,
			open: r.open,
			claimIssues: r.claimIssues,
			facts: r.facts,
		},
	};
	return article as unknown as Article & {
		generator: typeof article.generator;
	};
}
