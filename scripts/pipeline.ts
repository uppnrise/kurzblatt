import {
	appendFileSync,
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { parse, stringify } from "yaml";
import {
	articleSchema,
	countWords,
	loadContent,
	sourceSchema,
	termOccurrence,
	wordLimits,
} from "../src/lib/content.ts";
import { type Feed, readFeed } from "./news/feed.ts";
import { fresh, type Provider, parseDraft, workers } from "./news/model.ts";
import { allowed, berlinDate, generate, plan, select } from "./news/rules.ts";

const env = process.env;
const demoDate = "2026-12-20";
const live = process.argv.includes("--live");
const root = live ? "content" : "tests/fixtures/demo";
const started = live
	? new Date(env.STARTED_AT || Date.now())
	: new Date("2026-12-20T08:00:00Z");
const today = berlinDate(started);
const date = live ? env.TARGET || today : demoDate;
const month = date.slice(0, 7).replace("-", "/");
const editionPath = join("editions", month, `${date}.md`);
const newsPath = join("news", month);
const temp = mkdtempSync(join(tmpdir(), "kurzblatt-"));

function header(path: string) {
	const raw = readFileSync(path, "utf8");
	const match = /^---\n([\s\S]*?)\n---\n/.exec(raw);
	if (!match) throw new Error("Metadaten");
	return parse(match[1], { maxAliasCount: 0 });
}
function save(path: string, meta: unknown, body: string) {
	mkdirSync(dirname(path), { recursive: true });
	writeFileSync(path, `---\n${stringify(meta)}---\n\n${body}\n`, {
		flag: "wx",
	});
}
function output(key: string, value: string) {
	if (live && env.GITHUB_OUTPUT)
		appendFileSync(env.GITHUB_OUTPUT, `${key}=${value}\n`);
}

async function run() {
	if (
		live &&
		(env.LAUNCH !== "approved" ||
			env.GITHUB_REF !== "refs/heads/main" ||
			existsSync("content/sources/musterblatt.md"))
	)
		throw new Error("Freigabe");
	const mode = plan({
		today,
		target: live ? env.TARGET || undefined : undefined,
		start: live ? env.PILOT_START : undefined,
		reviewed: env.PILOT_REVIEWED === "true",
		critical: env.CRITICAL !== "false",
		alternate: env.CADENCE === "alternate",
		paused: live && env.MODE === "pause",
		manual: env.MODE !== "automatic",
		published: live && existsSync(join("content", editionPath)),
		open: live && env.PROPOSAL === "OPEN",
		rejected: env.PROPOSAL === "CLOSED",
	});
	if (mode === "skip") return;
	const dir = live ? join("scripts/news/queue", date) : join(root, newsPath);
	const feeds: Feed[] = live ? JSON.parse(env.FEEDS || "[]") : [];
	if (!Array.isArray(feeds) || feeds.length > 10) throw new Error("Quellen");
	if (!existsSync(dir) && feeds.length === 0) {
		if (!live) throw new Error("Testdaten fehlen");
		return;
	}
	const history = loadContent(root);
	const fixture = history.find((e) => e.date === demoDate);
	const prior = history.filter((e) => e.date < date);
	const cutoff = started.toISOString();
	const lastHourUTC = new Date(`${date}T22:00:00Z`);
	const sourceCutoff =
		date === today
			? cutoff
			: new Date(
					lastHourUTC.getTime() +
						(berlinDate(lastHourUTC) === date ? 3600000 : 0) -
						1,
				).toISOString();
	const endpoints: string[] = live ? JSON.parse(env.ENDPOINTS || "[]") : [];
	if (!Array.isArray(endpoints)) throw new Error("Quellen");
	const queue = [];
	const urls = new Set(
		prior
			.slice(0, 7)
			.flatMap((e) => e.articles.flatMap((a) => a.sources.map((s) => s.url))),
	);
	const inputs = [];
	for (const name of existsSync(dir) ? readdirSync(dir).sort() : []) {
		if (!name.startsWith(`${date}-`) || !name.endsWith(".md")) continue;
		const article = articleSchema.parse(header(join(dir, name)));
		if (`${article.id}.md` === name) inputs.push({ article, endpoints });
	}
	for (const feed of feeds) {
		if (!/^[a-z0-9-]+$/.test(feed.sourceId)) continue;
		const source = sourceSchema.parse(
			header(join(root, "sources", `${feed.sourceId}.md`)),
		);
		for (const article of await readFeed(feed, source, today)) {
			inputs.push({ article, endpoints: article.sources.map((s) => s.url) });
		}
	}
	for (const { article, endpoints } of inputs) {
		if (
			article.date !== date ||
			article.id !== `${date}-${article.slug}` ||
			article.revisions.length ||
			article.facts.some(
				(f) =>
					f.certainty === "disputed" ||
					!article.sources.some((s) => s.sourceId === f.sourceId),
			) ||
			!article.facts.some((f) => f.core) ||
			article.facts.some((f) => f.core && !article.factIds.includes(f.id)) ||
			article.factIds.some((id) => !article.facts.some((f) => f.id === id))
		)
			continue;
		const ok = article.sources.every((s) => {
			if (
				!/^[a-z0-9-]+$/.test(s.sourceId) ||
				urls.has(s.url) ||
				berlinDate(new Date(s.publishedAt)) > date
			)
				return false;
			if (
				!fresh(
					s.publishedAt,
					sourceCutoff,
					prior.find((e) => e.publishedAt < sourceCutoff)?.publishedAt,
				)
			)
				return false;
			const source = sourceSchema.parse(
				header(join(root, "sources", `${s.sourceId}.md`)),
			);
			// Simulate a fresh review for the offline fixture shared across two years.
			if (!live && source.sourceId === "musterblatt")
				source.checkedAt = demoDate;
			return (
				source.sourceId === s.sourceId &&
				source.allowedHosts.includes(new URL(s.licenseUrl).hostname) &&
				allowed(
					source,
					s.url,
					live ? endpoints : [`https://musterblatt.invalid/${article.slug}`],
					today,
				)
			);
		});
		if (!ok) continue;
		for (const s of article.sources) urls.add(s.url);
		queue.push(article);
	}
	queue.sort(
		(a, b) =>
			Number(b.category === "deutschland") -
				Number(a.category === "deutschland") ||
			b.sources[0].publishedAt.localeCompare(a.sources[0].publishedAt) ||
			a.id.localeCompare(b.id),
	);
	const candidates = select(
		queue,
		prior.slice(0, 7).flatMap((e) => e.articles.map((a) => a.eventKey)),
	);
	if (!candidates.length) {
		if (!live) throw new Error("Keine Testdaten");
		return;
	}
	const model = live ? env.MODEL || "" : "simulation";
	const simulated: Provider = async (prompt) => {
		const article = fixture?.articles.find(
			(a) => a.id === JSON.parse(prompt).id,
		);
		if (!article) throw new Error("Testdaten");
		return {
			raw: JSON.stringify({ text: article.text }),
			input: 0,
			output: 0,
		};
	};
	const provider = live
		? workers(env.ACCOUNT || "", env.AI_TOKEN || "", model)
		: simulated;
	const remaining = live
		? Number(env.QUOTA_DATE === today ? env.FREE_REMAINING : undefined)
		: 100;
	const cost = live ? Number(env.CALL_CEILING) : 10;
	if (
		!Number.isSafeInteger(remaining) ||
		!Number.isSafeInteger(cost) ||
		cost < 1 ||
		cost > remaining * 0.8
	)
		throw new Error("Budget");
	const usage: {
		id: string;
		input: number;
		output: number;
		neurons?: number;
		repair: boolean;
	}[] = [];
	const { accepted, calls } = await generate(
		candidates,
		remaining,
		cost,
		async (article, repair) => {
			const response = await provider(
				JSON.stringify({
					version: 2,
					id: article.id,
					level: article.level,
					format: `JSON mit genau einem Feld "text" als Zeichenkette. Schreibe auf Niveau ${article.level}, ${wordLimits[article.level].join("–")} Wörter. Beachte Fakten, Sicherheit und Wortformen.`,
					repair: repair
						? "Prüfe Format, Länge, Maße, Planung und Wortvorkommen."
						: undefined,
					facts: article.facts
						.filter((f) => article.factIds.includes(f.id))
						.map(({ id, statement, certainty }) => ({
							id,
							statement,
							certainty,
						})),
					terms: article.terms,
				}),
			);
			if (response.neurons !== undefined && response.neurons > cost)
				throw new Error("Budget überschritten");
			usage.push({
				neurons: response.neurons,
				id: article.id,
				input: response.input,
				output: response.output,
				repair,
			});
			const draft = parseDraft(
				response.raw,
				article.facts.filter((f) => article.factIds.includes(f.id)),
			);
			return { article, draft };
		},
		({ article, draft }) => {
			if (!draft) return false;
			const n = countWords(draft);
			const [min, max] = wordLimits[article.level];
			return (
				n >= min &&
				n <= max &&
				article.terms.every((t) => termOccurrence(draft, t))
			);
		},
	);
	accepted.sort((a, b) => a.article.level.localeCompare(b.article.level));
	if (!live && accepted.length !== 5)
		throw new Error("Testausgabe unvollständig");
	if (!accepted.length) throw new Error("Keine gültige Meldung");
	cpSync(root, temp, { recursive: true });
	const paths = [editionPath];
	if (!live) {
		rmSync(join(temp, editionPath));
		for (const item of fixture?.articles || [])
			rmSync(join(temp, newsPath, `${item.id}.md`));
	}
	for (const { article, draft } of accepted) {
		const path = join(newsPath, `${article.id}.md`);
		paths.push(path);
		save(
			join(temp, path),
			{ ...article, aiGenerated: true, generatedAt: cutoff },
			`## ${article.level}\n\n${draft}`,
		);
	}
	const full = accepted.length === 5;
	save(
		join(temp, editionPath),
		{
			schemaVersion: 1,
			date,
			generationMode: mode,
			status: full ? "complete" : "partial",
			publishedAt: new Date(live ? Date.now() : started).toISOString(),
			articleIds: accepted.map((a) => a.article.id),
		},
		full ? "" : "Heute gibt es weniger Meldungen als üblich.",
	);
	const edition = loadContent(temp).find((e) => e.date === date);
	if (!edition) throw new Error("Ausgabe fehlt");
	const report = {
		date,
		mode,
		model,
		version: 2,
		calls,
		remaining,
		reserved: cost * calls,
		usage,
		newSenses: 0,
		checks: "Struktur, Wortzahl, Quellen und Verweise geprüft",
		articles: edition.articles.map((a) => ({
			id: a.id,
			sources: a.sources.map((s) => s.url),
			level: a.level,
			words: a.wordCount,
		})),
	};
	console.log(JSON.stringify(report, null, 2));
	if (live) {
		for (const path of paths) {
			mkdirSync(dirname(join("content", path)), { recursive: true });
			cpSync(join(temp, path), join("content", path), {
				force: false,
				errorOnExist: true,
			});
		}
		output("mode", mode);
		output("date", date);
	}
}

try {
	await run();
} catch (error) {
	if (!live) throw error;
	console.error("Erstellung fehlgeschlagen. Keine Veröffentlichung.");
	process.exitCode = 1;
} finally {
	rmSync(temp, { recursive: true, force: true });
}
