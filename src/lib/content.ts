import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { z } from "zod";
import { fidelity, wordIssues } from "./fidelity.ts";

export const levels = ["A2", "B1", "B2"] as const;
export type Level = (typeof levels)[number];
export const categories = {
	deutschland: "Deutschland",
	welt: "Welt",
	wirtschaft: "Wirtschaft",
	technik: "Technik und Wissenschaft",
	alltag: "Alltag",
	sport: "Sport",
	kultur: "Kultur",
	umwelt: "Umwelt",
	spiele: "Videospiele",
};
export const slots = { A2: 2, B1: 2, B2: 1 } as const;
export const wordLimits = {
	A2: [60, 80],
	B1: [80, 120],
	B2: [120, 150],
} as const;
const speed = { A2: 80, B1: 100, B2: 120 };
export function slugify(title: string) {
	const slug = title
		.normalize()
		.toLowerCase()
		.replaceAll("ä", "ae")
		.replaceAll("ö", "oe")
		.replaceAll("ü", "ue")
		.replaceAll("ß", "ss")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");
	if (!slug) throw Error("Bitte einen Kurztitel angeben.");
	return slug;
}
export function termOccurrence(
	text: string,
	t: { surface: string; occurrence: number },
) {
	const literal = t.surface.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const boundary = "[\\p{L}\\p{M}\\p{N}_‑-]";
	return [
		...text.matchAll(
			new RegExp(`(?<!${boundary})${literal}(?!${boundary})`, "gu"),
		),
	][t.occurrence - 1];
}
export function countWords(text: string) {
	return (
		text.match(/[\p{L}\p{M}\d]+(?:[-‑][\p{L}\p{M}\d]+|(?<=\d)[.,]\d+)*/gu)
			?.length ?? 0
	);
}
const s = z
	.string()
	.trim()
	.min(1)
	.regex(/^[^<>{}`]+$/);
const key = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const date = z.iso.date();
const utc = z.iso.datetime();
const url = z.url({ protocol: /^https$/ }).refine((value) => {
	const u = new URL(value);
	return !u.username && !u.password && !u.port;
});
const version = { schemaVersion: z.literal(1) };
const distinct = (values: string[]) => new Set(values).size === values.length;
const ids = z.array(key).min(1).refine(distinct);
export const sourceSchema = z.strictObject({
	...version,
	sourceId: key,
	publisher: s,
	scope: s,
	manualReuse: z.strictObject({ url, credit: s, changes: s }).optional(),
	allowedHosts: z.array(z.string().regex(/^[a-z0-9.-]+$/)).min(1),
	termsUrl: url,
	license: s,
	attributionTemplate: s,
	exclusions: z.array(s),
	checkedAt: date,
	reviewBy: date,
	state: z.enum(["candidate", "approved", "suspended", "rejected"]),
	permissions: z.strictObject({
		retrieval: z.boolean(),
		aiProcessing: z.boolean(),
		adaptation: z.boolean(),
		gitStorage: z.boolean(),
		webPublication: z.boolean(),
	}),
});
export type Source = z.infer<typeof sourceSchema>;
export const termLimits = { min: 5, max: 8 } as const;
const termSchema = z.strictObject({
	senseId: key,
	surface: s,
	occurrence: z.number().int().positive(),
});
const phrase = s.max(100).regex(/[\p{L}\p{N}]/u);
const phrases = z.array(phrase).min(1).max(8).optional();
const fact = z.strictObject({
	headlineAnyOf: phrases,
	officialNames: phrases,
	learningWords: phrases,
	contact: z
		.strictObject({ recipient: phrase, email: z.email(), notice: s.max(350) })
		.optional(),
	constraints: z
		.array(
			z.strictObject({
				subject: phrase.optional(),
				anyOf: z.array(phrase).min(1).max(5),
			}),
		)
		.min(1)
		.max(8)
		.optional(),
	id: key,
	sourceId: key,
	locator: s,
	statement: s,
	core: z.boolean(),
	certainty: z.enum(["planned", "confirmed", "estimated", "disputed"]),
});
export const articleSchema = z.strictObject({
	...version,
	id: key,
	date,
	slug: key,
	title: s,
	category: z.enum(Object.keys(categories) as [keyof typeof categories]),
	eventKey: s,
	generatedAt: utc,
	aiGenerated: z.boolean(),
	sources: z
		.array(
			z.strictObject({
				sourceId: key,
				url,
				publishedAt: utc,
				accessedAt: utc,
				attribution: s,
				licenseUrl: url,
				changes: s,
			}),
		)
		.min(1),
	facts: z
		.array(fact)
		.min(1)
		.refine(
			(fs) =>
				fs.some((f) => f.core) &&
				!fs.some((f) => f.core && f.certainty === "disputed") &&
				distinct(fs.map((f) => f.id)),
		),
	level: z.enum(levels),
	factIds: ids,
	terms: z.array(termSchema).min(termLimits.min).max(termLimits.max),
	revisions: z
		.array(
			z.strictObject({
				timestamp: utc,
				reason: s,
			}),
		)
		.refine((rs) =>
			rs.every(
				(r, i) =>
					!i || Date.parse(r.timestamp) > Date.parse(rs[i - 1].timestamp),
			),
		),
});
const previewArticleSchema = articleSchema.extend({
	sources: z
		.array(
			articleSchema.shape.sources.element.extend({
				publishedAt: z.union([utc, date]),
			}),
		)
		.min(1),
});
const editionSchema = z.strictObject({
	...version,
	date,
	articleIds: ids,
	status: z.enum(["complete", "partial"]),
	publishedAt: utc.nullable(),
	generationMode: z.enum(["manual", "automatic"]),
});
const base = {
	...version,
	senseId: key,
	lemma: s,
	senseLabel: z.string().trim().min(1).max(40).optional(),
	reference: z.strictObject({ publisher: s, url }).optional(),
	aliases: z.array(key).optional(),
};
const dictionary = z.discriminatedUnion("partOfSpeech", [
	z.strictObject({
		...base,
		partOfSpeech: z.literal("noun"),
		forms: z.strictObject({
			article: z.enum(["der", "die", "das"]),
			gender: z.enum(["maskulin", "feminin", "neutrum"]),
			plural: s,
		}),
	}),
	z.strictObject({
		...base,
		partOfSpeech: z.literal("verb"),
		forms: z.strictObject({ infinitive: s, present: s, past: s, perfect: s }),
	}),
	z.strictObject({
		...base,
		partOfSpeech: z.literal("adjective"),
		forms: z.union([
			z.strictObject({ base: s, comparative: s, superlative: s }),
			z.strictObject({ base: s, note: s }),
		]),
	}),
	z.strictObject({
		...base,
		partOfSpeech: z.literal("phrase"),
		forms: z.strictObject({ phrase: s, usage: s }),
	}),
]);
type Meaning = {
	reference?: { publisher: string; url: string };
	lemma: string;
	senseLabel?: string;
	partOfSpeech: string;
	forms: string;
	definition: string;
	examples: string[];
};
// Shared by the release build and the desk so both reject the same
// malformed dictionary text. The messages are relative to one entry.
export function entryFormatIssues(
	definition: string,
	examples: readonly string[],
) {
	const closed = (text: string) => /[.!?]["“”»)]?$/u.test(text.trim());
	return [
		...(closed(definition) ? [] : ["Erklärung · Satzzeichen am Ende fehlt."]),
		...examples.flatMap((example, i) => [
			...(example.trim().startsWith(",")
				? [`Beispiel ${i + 1} · Komma am Satzanfang entfernen.`]
				: []),
			...(closed(example)
				? []
				: [`Beispiel ${i + 1} · Satzzeichen am Ende fehlt.`]),
		]),
	];
}
export type Term = z.infer<typeof termSchema> &
	Meaning & { start: number; end: number };
type Reading = {
	text: string;
	wordCount: number;
	minutes: number;
	terms: Term[];
	factIds: string[];
};
export type Article = Omit<z.infer<typeof articleSchema>, "terms"> &
	Reading & {
		path: string;
	};
export type Edition = Omit<z.infer<typeof editionSchema>, "publishedAt"> & {
	notice: string;
	publishedAt: string;
	articles: Article[];
};

function check(
	ok: unknown,
	file: string,
	path: string,
	reason: string,
): asserts ok {
	if (!ok) throw Error(`${file} · ${path} · ${reason}`);
}
export function contactMarkdown(a: Pick<Article, "facts" | "factIds">) {
	const blocks = a.facts.flatMap((f) =>
		a.factIds.includes(f.id) && f.contact
			? [[f.contact.recipient, f.contact.email, f.contact.notice].join("\n\n")]
			: [],
	);
	return blocks.length ? "\n\n## Kontakt\n\n" + blocks.join("\n\n") : "";
}
function sections(body: string, file: string, expected?: Level) {
	const parts = body.split(/^## ([^\n]*)$/m);
	const heads = parts.filter((_, i) => i % 2);
	check(
		!parts[0] &&
			heads.length &&
			distinct(heads) &&
			heads.join(",") ===
				(expected ?? levels.filter((l) => heads.includes(l)).join(",")),
		file,
		expected ?? "A2, B1, B2",
		"Abschnitte fehlen, sind doppelt oder falsch sortiert.",
	);
	const result = new Map<string, string>();
	heads.forEach((h, i) => {
		const text = parts[2 * i + 2].trim();
		check(/\p{L}/u.test(text), file, h, "Text fehlt.");
		result.set(h, text);
	});
	return result;
}
function files<T extends z.ZodType>(root: string, folder: string, schema: T) {
	const dir = join(root, folder);
	return readdirSync(dir, { recursive: true, encoding: "utf8" })
		.filter((path) => path.endsWith(".md"))
		.sort()
		.map((path) => {
			const file = join(dir, path);
			const raw = new TextDecoder("utf8", { fatal: true })
				.decode(readFileSync(file))
				.replaceAll("\r\n", "\n")
				.normalize();
			const match = raw.match(/^---\n([\s\S]*?)\n---(?:\n|$)([\s\S]*)$/);
			check(match, file, "YAML", "Kopfdaten fehlen.");
			let fields: unknown;
			try {
				fields = parse(match[1], {
					uniqueKeys: true,
					maxAliasCount: 0,
					logLevel: "error",
				});
			} catch {
				throw Error(`${file} · YAML · Ungültige oder doppelte Angaben.`);
			}
			const result = schema.safeParse(fields);
			if (!result.success)
				throw Error(
					result.error.issues
						.map(
							(i) =>
								file +
								" · " +
								(i.path.join(".") || "YAML") +
								" · Feld fehlt oder enthält eine ungültige Angabe.",
						)
						.join("\n"),
				);
			const body = match[2].trim();
			check(
				!/[<>{}`]|^\s*#(?!# )|!\[|\]\(/m.test(body),
				file,
				"Text",
				"Nur Absätze und erlaubte Überschriften verwenden.",
			);
			return { file, path, data: result.data, body };
		});
}
function dated(date: string, id: string) {
	return `${date.slice(0, 7).replace("-", "/")}/${id}.md`;
}
export function loadSources(root: string) {
	const sources = new Map<string, Source>();
	for (const { file, path, data: d, body } of files(
		root,
		"sources",
		sourceSchema,
	)) {
		check(
			path === `${d.sourceId}.md` && body && d.checkedAt <= d.reviewBy,
			file,
			"sourceId",
			"Kennung, Prüfzeitraum oder Begründung fehlt oder ist falsch.",
		);
		sources.set(d.sourceId, d);
	}
	return sources;
}
export function loadContent(
	root = "content",
	{ preview = false } = {},
): Edition[] {
	const sources = loadSources(root);
	const meanings = new Map<string, Map<string, Meaning>>();
	for (const { file, path, data: d, body } of files(
		root,
		"vocabulary",
		dictionary,
	)) {
		check(
			path === `${d.senseId[0]}/${d.senseId}.md`,
			file,
			"senseId",
			"Dateiname stimmt nicht.",
		);
		const entries = new Map<string, Meaning>();
		const forms =
			d.partOfSpeech === "noun"
				? d.forms.article +
					" " +
					d.lemma +
					" (" +
					d.forms.gender +
					"), " +
					(d.forms.plural === "kein Plural" ? "" : "die ") +
					d.forms.plural
				: Object.values(d.forms).join(", ");
		const partOfSpeech = {
			noun: "Nomen",
			verb: "Verb",
			adjective: "Adjektiv",
			phrase: "Wendung",
		}[d.partOfSpeech];
		for (const [level, text] of sections(body, file)) {
			const m = text.match(/^([^\n]+)\n+[-*] (.+)\n[-*] (.+)$/);
			check(m, file, level, "Eine Erklärung und genau zwei Beispiele angeben.");
			for (const issue of entryFormatIssues(m[1], [m[2], m[3]]))
				check(false, file, level, issue);
			entries.set(level, {
				lemma: d.lemma,
				...(d.senseLabel ? { senseLabel: d.senseLabel } : {}),
				...(d.reference ? { reference: d.reference } : {}),
				forms,
				partOfSpeech,
				definition: m[1],
				examples: m.slice(2),
			});
		}
		for (const id of [d.senseId, ...(d.aliases ?? [])]) {
			check(!meanings.has(id), file, "senseId", "Doppelte Kennung.");
			meanings.set(id, entries);
		}
	}
	const news = new Map<string, Article>();
	for (const { file, path, data: d, body } of files(
		root,
		"news",
		preview ? previewArticleSchema : articleSchema,
	)) {
		check(
			path === dated(d.date, d.id) && d.id === `${d.date}-${d.slug}`,
			file,
			"id",
			"Datum, Dateiname und Kennung müssen übereinstimmen.",
		);
		for (const item of d.sources) {
			const source = sources.get(item.sourceId);
			check(
				source &&
					((preview && source.state === "candidate") ||
						(source.state === "approved" &&
							Object.values(source.permissions).every(Boolean))) &&
					[item.url, item.licenseUrl].every((u) =>
						source.allowedHosts.includes(new URL(u).hostname),
					),
				file,
				"sources",
				"Quelle oder Adresse nicht freigegeben.",
			);
		}
		for (const f of d.facts) {
			const docs = d.sources.filter((a) => a.sourceId === f.sourceId);
			check(
				docs.length === 1 || docs.some((a) => f.locator.includes(a.url)),
				file,
				`facts.${f.id}`,
				"Eindeutiger Beleg fehlt.",
			);
		}
		const { level, factIds, terms } = d;
		const contact = contactMarkdown(d);
		const passage =
			contact && body.endsWith(contact) ? body.slice(0, -contact.length) : body;
		const text = sections(passage, file, level).get(level);
		check(text, file, level, "Text fehlt.");
		check(
			factIds.every((id) => d.facts.some((f) => f.id === id)) &&
				d.facts.every((f) => !f.core || factIds.includes(f.id)),
			file,
			`${level}.factIds`,
			"Kernaussage fehlt oder Aussage unbekannt.",
		);
		if (!preview) {
			const issues = [...fidelity(text, d), ...wordIssues(d, terms)];
			check(!issues.length, file, "facts", issues.join(" "));
		}
		const spans = terms
			.map((t, i) => {
				const field = `${level}.terms[${i}]`;
				const meaning = meanings.get(t.senseId)?.get(level);
				check(meaning, file, field, "Worterklärung fehlt.");
				const occurrence = termOccurrence(text, t);
				check(occurrence, file, field, "Wort an dieser Stelle nicht gefunden.");
				return {
					...t,
					...meaning,
					start: occurrence.index,
					end: occurrence.index + t.surface.length,
				};
			})
			.sort((a, b) => a.start - b.start);
		check(
			spans.every((t, i) => !i || spans[i - 1].end <= t.start),
			file,
			`${level}.terms`,
			"Markierungen überlappen sich.",
		);
		const wordCount = countWords(text);
		news.set(d.id, {
			...d,
			text,
			wordCount,
			minutes: Math.max(1, Math.ceil(wordCount / speed[level])),
			terms: spans,
			path: `${d.date.replaceAll("-", "/")}/${d.slug}/`,
		});
	}
	const editions = files(root, "editions", editionSchema).map(
		({ file, path, data: d, body }) => {
			check(d.publishedAt || preview, file, "publishedAt", "Freigabe fehlt.");
			check(
				path === dated(d.date, d.date),
				file,
				"date",
				"Datum passt nicht zur Datei.",
			);
			check(
				d.status === "complete"
					? d.articleIds.length === 5
					: d.articleIds.length < 5 && body,
				file,
				"articleIds",
				"Anzahl oder Hinweis zur Teilausgabe prüfen.",
			);
			const articles = d.articleIds.map((id) => {
				const a = news.get(id);
				check(
					a?.date === d.date,
					file,
					"articleIds",
					"Artikel fehlt oder hat ein anderes Datum.",
				);
				news.delete(id);
				return a;
			});
			check(
				distinct(articles.map((a) => a.eventKey)),
				file,
				"eventKey",
				"Doppeltes Ereignis.",
			);
			check(
				levels.every(
					(level) =>
						articles.filter((a) => a.level === level).length <= slots[level],
				),
				file,
				"articleIds",
				"Zu viele Meldungen für ein Sprachniveau.",
			);
			return { ...d, publishedAt: d.publishedAt ?? "", articles, notice: body };
		},
	);
	check(!news.size, root, "news", "Artikel ohne zugehörige Ausgabe.");
	return editions.reverse();
}
