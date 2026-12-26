import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { parse, stringify } from "yaml";
import { z } from "zod";
import {
	categories,
	entryFormatIssues,
	loadSources,
	termOccurrence,
} from "../../src/lib/content.ts";

// Promotes one checked generator draft into the content model: an article with
// full front matter, a dictionary entry for each learning word and an edition
// file. Everything the generator cannot know (source record, part of speech,
// forms) comes from the editor's plan; nothing is guessed. The caller proves the
// result by loading the tree with the real loader.
type Level = "A2" | "B1" | "B2";
const order: Level[] = ["A2", "B1", "B2"];
export type Sense = {
	lemma: string;
	partOfSpeech: "noun" | "verb" | "adjective" | "phrase";
	forms: Record<string, string>;
	senseLabel?: string;
	senseId?: string;
};
export type Plan = {
	date: string;
	generatedAt: string;
	slug: string;
	category: keyof typeof categories;
	eventKey: string;
	source: {
		sourceId: string;
		url: string;
		publishedAt: string;
		accessedAt: string;
		attribution: string;
		licenseUrl: string;
		changes: string;
	};
	senses: Record<string, Sense>;
};
export type Input = {
	level: Level;
	title: string;
	text: string;
	notice: string;
	heading: string;
	terms: { surface: string; definition: string; examples: string[] }[];
};
export type File = { path: string; content: string };

export const senseIdOf = (lemma: string) =>
	lemma
		.toLowerCase()
		.replaceAll("ä", "ae")
		.replaceAll("ö", "oe")
		.replaceAll("ü", "ue")
		.replaceAll("ß", "ss")
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/gu, "")
		.replace(/[^a-z0-9]+/gu, "-")
		.replace(/^-+|-+$/gu, "");

const sectionOf = (level: string, definition: string, examples: string[]) =>
	`## ${level}\n\n${definition.trim()}\n\n${examples.map((e) => `- ${e.trim()}`).join("\n")}\n`;
function vocabularyFile(
	root: string,
	id: string,
	sense: Sense,
	level: Level,
	definition: string,
	examples: string[],
): File | null {
	const path = `vocabulary/${id[0]}/${id}.md`;
	const full = join(root, path);
	if (!existsSync(full))
		return {
			path,
			content: `---\n${stringify({
				schemaVersion: 1,
				senseId: id,
				lemma: sense.lemma,
				...(sense.senseLabel ? { senseLabel: sense.senseLabel } : {}),
				partOfSpeech: sense.partOfSpeech,
				forms: sense.forms,
			})}---\n\n${sectionOf(level, definition, examples)}`,
		};
	const raw = readFileSync(full, "utf8").replaceAll("\r\n", "\n");
	const parts = raw.split(/^## ([^\n]*)$/m);
	const levels = parts.filter((_, i) => i % 2);
	// The dictionary text wins over the generator's: an existing level is reused.
	if (levels.includes(level)) return null;
	const kept = new Map<string, string>();
	for (const [i, l] of levels.entries()) kept.set(l, parts[2 * i + 2].trim());
	const [definitionLine, ...rest] = [
		definition.trim(),
		...examples.map((e) => `- ${e.trim()}`),
	];
	kept.set(level, [definitionLine, "", ...rest].join("\n"));
	const body = order
		.filter((l) => kept.has(l))
		.map((l) => `## ${l}\n\n${kept.get(l)}\n`)
		.join("\n");
	return { path, content: `${parts[0].trimEnd()}\n\n${body}` };
}

export function promoteArticle(root: string, a: Input, plan: Plan) {
	const issues: string[] = [];
	const none = { files: [] as File[], issues };
	if (!(plan.category in categories))
		issues.push(`Kategorie unbekannt: ${plan.category}`);
	const sources = existsSync(join(root, "sources"))
		? loadSources(root)
		: new Map();
	if (!sources.has(plan.source.sourceId))
		issues.push(
			`Quellenangabe fehlt: Es gibt keine Datei sources/${plan.source.sourceId}.md. Sie muss die Person anlegen, die die Rechte geprüft hat.`,
		);
	const used: { surface: string; id: string; sense: Sense }[] = [];
	for (const t of a.terms) {
		const sense = plan.senses[t.surface];
		if (!sense) {
			issues.push(`${t.surface} · Angaben zum Lernwort fehlen im Plan.`);
			continue;
		}
		const forms = Object.values(sense.forms ?? {});
		if (!sense.lemma?.trim() || !forms.length || forms.some((f) => !f?.trim()))
			issues.push(`${t.surface} · Grundform und Formen vollständig angeben.`);
		for (const issue of entryFormatIssues(t.definition, t.examples))
			issues.push(`${t.surface} · ${issue}`);
		const id = sense.senseId ?? senseIdOf(sense.lemma ?? "");
		if (!/^[a-z0-9]+(-[a-z0-9]+)*$/u.test(id))
			issues.push(`${t.surface} · Kennung ungültig: ${id}`);
		used.push({ surface: t.surface, id, sense });
	}
	const spans = a.terms
		.map((t) => ({
			surface: t.surface,
			hit: termOccurrence(a.text, {
				surface: t.surface,
				occurrence: 1,
			} as never),
		}))
		.map((x) => ({ ...x, start: x.hit?.index ?? -1 }));
	for (const s of spans)
		if (s.start < 0) issues.push(`${s.surface} · Wort steht nicht im Text.`);
	const sorted = spans
		.filter((s) => s.start >= 0)
		.sort((x, y) => x.start - y.start);
	sorted.forEach((s, i) => {
		const prev = sorted[i - 1];
		if (prev && prev.start + prev.surface.length > s.start)
			issues.push(
				`${prev.surface} · ${s.surface} · Markierungen überlappen sich.`,
			);
	});
	if (issues.length) return none;

	const files: File[] = [];
	const done = new Set<string>();
	a.terms.forEach((t, i) => {
		const { id, sense } = used[i];
		if (done.has(id)) return;
		done.add(id);
		const f = vocabularyFile(
			root,
			id,
			sense,
			a.level,
			t.definition,
			t.examples,
		);
		if (f) files.push(f);
	});
	const id = `${plan.date}-${plan.slug}`;
	const month = plan.date.slice(0, 7).replace("-", "/");
	const front = stringify({
		schemaVersion: 1,
		id,
		date: plan.date,
		slug: plan.slug,
		title: a.title,
		category: plan.category,
		eventKey: plan.eventKey,
		generatedAt: plan.generatedAt,
		aiGenerated: true,
		sources: [plan.source],
		facts: [
			{
				id: "f1",
				sourceId: plan.source.sourceId,
				locator: `Bekanntmachung · ${a.heading} · ${plan.source.url}`,
				statement: a.notice,
				core: true,
				certainty: "confirmed",
			},
		],
		revisions: [],
		level: a.level,
		terms: a.terms.map((t, i) => ({
			senseId: used[i].id,
			surface: t.surface,
			occurrence: 1,
		})),
		factIds: ["f1"],
	});
	files.push({
		path: `news/${month}/${id}.md`,
		content: `---\n${front}---\n\n## ${a.level}\n\n${a.text.trim()}\n`,
	});
	// Edition: one file per day, extended when it exists.
	const editionPath = `editions/${month}/${plan.date}.md`;
	let articleIds = [id];
	if (existsSync(join(root, editionPath))) {
		const m = readFileSync(join(root, editionPath), "utf8").match(
			/^---\n([\s\S]*?)\n---/,
		);
		const ids: string[] = (m && parse(m[1]).articleIds) ?? [];
		articleIds = [...new Set([...ids, id])];
	}
	const complete = articleIds.length === 5;
	files.push({
		path: editionPath,
		content: `---\n${stringify({
			schemaVersion: 1,
			date: plan.date,
			status: complete ? "complete" : "partial",
			generationMode: "manual",
			publishedAt: null,
			articleIds,
		})}---\n\n${complete ? "Vollständige Ausgabe, noch nicht freigegeben." : "Teilausgabe aus Entwürfen. Noch nicht geprüft und nicht freigegeben."}\n`,
	});
	return { files, issues };
}

export function writeFiles(root: string, files: File[]) {
	for (const f of files) {
		if (isAbsolute(f.path) || f.path.split("/").includes(".."))
			throw Error(`Pfad nicht erlaubt: ${f.path}`);
		const full = join(root, f.path);
		mkdirSync(dirname(full), { recursive: true });
		writeFileSync(full, f.content);
	}
}

const text = z.string().trim().min(1);
const planSchema = z.strictObject({
	date: z.iso.date(),
	generatedAt: z.iso.datetime(),
	slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/u),
	category: z.enum(Object.keys(categories) as [keyof typeof categories]),
	eventKey: text,
	source: z.strictObject({
		sourceId: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/u),
		url: z.url({ protocol: /^https$/u }),
		publishedAt: z.union([z.iso.datetime(), z.iso.date()]),
		accessedAt: z.iso.datetime(),
		attribution: text,
		licenseUrl: z.url({ protocol: /^https$/u }),
		changes: text,
	}),
	senses: z.record(
		z.string(),
		z.strictObject({
			lemma: text,
			partOfSpeech: z.enum(["noun", "verb", "adjective", "phrase"]),
			forms: z.record(z.string(), z.string()),
			senseLabel: text.optional(),
			senseId: z.string().optional(),
		}),
	),
});
// The editor's plan: source facts and dictionary data the generator cannot know.
export function parsePlan(value: unknown): Plan {
	const r = planSchema.safeParse(value);
	if (!r.success)
		throw Error(
			r.error.issues
				.map((i) => `${i.path.join(".") || "Plan"} · ${i.message}`)
				.join("\n"),
		);
	return r.data as Plan;
}
