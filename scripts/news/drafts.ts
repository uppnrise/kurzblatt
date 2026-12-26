import {
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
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

// Drafts hold real notices and edits. They may live only below <root>/.review,
// which git ignores; "..", absolute paths elsewhere and ".review" itself fail.
export function insideReview(root: string, folder: string) {
	const base = resolve(root, ".review");
	const path = resolve(root, folder || ".");
	const rel = relative(base, path);
	if (!folder || !rel || rel.startsWith("..") || isAbsolute(rel))
		throw Error("Entwürfe gehören in einen Unterordner von .review/.");
	return path;
}
// Resume: a finished draft is kept, but only if it belongs to the same notice.
// Ids are positions, so an inserted or corrected notice must not inherit one.
export function pendingNotices<
	T extends { id: string; heading: string; notice: string },
>(notices: T[], dir: string) {
	return notices.filter((n) => {
		const file = join(dir, `${n.id}.json`);
		if (!existsSync(file)) return true;
		let stored: Partial<Draft>;
		try {
			stored = JSON.parse(readFileSync(file, "utf8"));
		} catch {
			throw Error(`${n.id}.json ist kein gültiger Entwurf.`);
		}
		if (stored.notice !== n.notice || stored.heading !== n.heading)
			throw Error(
				`${n.id}.json gehört zu einem anderen Beleg. Anderen Ordner wählen oder den Entwurf bewusst löschen.`,
			);
		return false;
	});
}
