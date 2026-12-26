import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { StagedResult } from "./staged.ts";
import { deskArticle } from "./staged-articles.ts";

export type Draft = {
	id: string;
	heading: string;
	notice: string;
	date: string;
	result: StagedResult;
};

// One JSON file per notice, so a run can stop and resume and the desk can
// load whatever exists. Private: the folder belongs under the ignored .review.
export function saveDraft(dir: string, draft: Draft) {
	mkdirSync(dir, { recursive: true });
	writeFileSync(join(dir, `${draft.id}.json`), JSON.stringify(draft, null, 1), {
		mode: 0o600,
	});
}
export function loadDrafts(dir: string) {
	const files = readdirSync(dir)
		.filter((f) => /^n\d+\.json$/u.test(f))
		.sort(
			(a, b) =>
				Number.parseInt(a.slice(1), 10) - Number.parseInt(b.slice(1), 10),
		);
	if (!files.length) throw Error("Entwürfe fehlen.");
	return files.map((file) => {
		let draft: Draft;
		try {
			draft = JSON.parse(readFileSync(join(dir, file), "utf8"));
		} catch {
			throw Error(`${file} ist kein gültiger Entwurf.`);
		}
		return deskArticle(draft.result, draft);
	});
}
