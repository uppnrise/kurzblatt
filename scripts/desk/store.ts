import { createHash } from "node:crypto";
import {
	existsSync,
	mkdirSync,
	readFileSync,
	renameSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { stringify } from "yaml";
import { z } from "zod";
import type { Source } from "../../src/lib/content.ts";
import {
	type Article,
	contactMarkdown,
	countWords,
	termLimits,
	wordLimits,
} from "../../src/lib/content.ts";
import { evidenceIssues, wordIssues } from "../../src/lib/fidelity.ts";
import { problems } from "../news/editorial.ts";
import { quality, vocabularyChecks } from "../news/quality.ts";
import { allowed, berlinDate, manualReuse } from "../news/rules.ts";

const edit = z.strictObject({
	id: z.string(),
	version: z.string(),
	text: z.string().max(4000),
	note: z.string().max(2000),
	status: z.enum(["open", "checked", "rejected"]),
});
function hash(value: unknown) {
	return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
type Prior = Pick<Article, "id" | "level" | "text" | "title" | "terms"> & {
	note: string;
	quality: ReturnType<typeof quality>;
};
export function desk(
	dir: string,
	articles: Article[],
	baseline?: Prior[],
	sources?: Map<string, Source>,
) {
	const prior = new Map(baseline?.map((item) => [item.id, item]));
	if (
		baseline &&
		(prior.size !== articles.length ||
			baseline.length !== articles.length ||
			articles.some((a) => prior.get(a.id)?.level !== a.level))
	)
		throw Error("Ausgaben stimmen nicht überein.");
	mkdirSync(dir, { recursive: true });
	function file(a: Article) {
		return join(dir, `${hash(a)}.json`);
	}
	function immutableIssues(a: Article) {
		return [
			...evidenceIssues(a),
			...(a.terms.length < termLimits.min || a.terms.length > termLimits.max
				? [
						`Lernwörter prüfen · ${a.terms.length} vorhanden, benötigt werden ${termLimits.min} bis ${termLimits.max}.`,
					]
				: []),
			...wordIssues(a, a.terms),
			...vocabularyChecks(a.level, a.terms).errors,
		];
	}
	function read(a: Article) {
		const path = file(a);
		const change = existsSync(path)
			? edit.parse(JSON.parse(readFileSync(path, "utf8")))
			: { id: a.id, text: a.text, note: "", status: "open", version: hash(a) };
		return {
			...a,
			...change,
			previous: prior.get(a.id),
			quality: quality(change.text, a),
			limits: wordLimits[a.level],
			count: countWords(change.text),
			manualReuseReviewed:
				a.sources.length > 0 &&
				a.sources.every((s) => {
					const source = sources?.get(s.sourceId);
					return !!source && manualReuse(source, s, berlinDate(new Date()));
				}),
			rightsApproved:
				a.sources.length > 0 &&
				a.sources.every((s) => {
					const source = sources?.get(s.sourceId);
					return (
						!!source && allowed(source, s.url, [s.url], berlinDate(new Date()))
					);
				}),
			sourceBlockers: immutableIssues(a),
			warnings: [
				...new Set([
					...problems(change.text, a, a.terms),
					...immutableIssues(a),
				]),
			],
		};
	}
	function save(input: unknown) {
		const change = edit.parse(input);
		const a = articles.find((item) => item.id === change.id);
		if (!a || change.version !== read(a).version)
			throw Error("Bitte neu laden. Der Entwurf hat sich geändert.");
		if (
			change.status === "checked" &&
			(immutableIssues(a).length || problems(change.text, a, a.terms).length)
		)
			throw Error("Bitte zuerst alle Hinweise prüfen.");
		const path = file(a);
		writeFileSync(
			`${path}.tmp`,
			JSON.stringify({ ...change, version: hash(change) }),
			{ mode: 0o600 },
		);
		renameSync(`${path}.tmp`, path);
		return read(a);
	}
	function markdown(id: string, version: string) {
		const a = articles.find((item) => item.id === id);
		if (!a) throw Error();
		// A generator draft has no source record, no dictionary senses and carries
		// the private notice. It must be promoted, never exported as it is.
		if ("generator" in a)
			throw Error("Generator-Entwürfe lassen sich nicht exportieren.");
		const item = read(a);
		if (
			item.version !== version ||
			item.status !== "checked" ||
			item.warnings.length
		)
			throw Error();
		const { wordCount, minutes, path, text, terms, ...meta } = a;
		const header = {
			...meta,
			terms: terms.map(({ surface, senseId, occurrence }) => ({
				surface,
				senseId,
				occurrence,
			})),
		};
		return (
			"---\n" +
			stringify(header) +
			"---\n\n## " +
			a.level +
			"\n\n" +
			item.text.trim() +
			contactMarkdown(a) +
			"\n"
		);
	}
	return { markdown, list: () => articles.map(read), save };
}
