import { expect, test } from "vitest";
import {
	allowed,
	berlinDate,
	deploy,
	generate,
	plan,
	select,
} from "../scripts/news/rules.ts";

const today = "2027-03-15";
const options = { today, start: "2027-03-01", reviewed: true, critical: false };
test("Berlin calendar boundaries and alternating schedule", () => {
	expect(berlinDate(new Date("2027-03-28T22:30Z"))).toBe("2027-03-29");
	expect(berlinDate(new Date("2027-10-31T22:30Z"))).toBe("2027-10-31");
	expect(plan({ ...options, today: "2027-04-01", alternate: true })).toBe(
		"skip",
	);
	expect(plan({ ...options, today: "2027-04-02", alternate: true })).toBe(
		"automatic",
	);
	expect(() => plan({ ...options, target: "2027-02-29" })).toThrow();
	expect(() => plan({ ...options, target: "2027-03-16" })).toThrow();
});
test("pilot, blocks, catch-up and retries", () => {
	for (const change of [
		{ today: "2027-03-01" },
		{ today: "2027-03-14" },
		{ start: undefined },
		{ critical: true },
		{ reviewed: false },
		{ target: "2027-03-02" },
		{ rejected: true },
		{ manual: true },
	])
		expect(plan({ ...options, ...change })).toBe("manual");
	expect(plan(options)).toBe("automatic");
	for (const change of [{ paused: true }, { open: true }, { published: true }])
		expect(plan({ ...options, ...change })).toBe("skip");
});
test("review must cover exact endpoint, date and every permission", () => {
	const url = "https://example.invalid/item";
	const rights = {
		state: "approved",
		checkedAt: "2027-03-01",
		reviewBy: "2027-05-01",
		license: "demo",
		allowedHosts: ["example.invalid"],
		permissions: {
			retrieval: true,
			aiProcessing: true,
			adaptation: true,
			gitStorage: true,
			webPublication: true,
		},
	};
	expect(allowed(rights, url, [url], today)).toBe(true);
	for (const change of [
		{ state: "candidate" },
		{ license: "" },
		{ reviewBy: "2027-03-14" },
		{ permissions: { ...rights.permissions, gitStorage: false } },
	])
		expect(allowed({ ...rights, ...change }, url, [url], today)).toBe(false);
	for (const other of [
		`${url}/redirect`,
		`${url}?x=1`,
		url.replace("https", "http"),
	])
		expect(allowed(rights, other, [url], today)).toBe(false);
});
test("deduplicate events and prioritize topic variety before backups", () => {
	const a = { eventKey: "a", category: "sport" },
		b = { ...a, eventKey: "b" },
		c = { eventKey: "c", category: "politik" };
	expect(select([a, b, { ...a }, c], [])).toEqual([a, c, b]);
	expect(select([a, b], ["a", "b"])).toEqual([]);
});
test("reserve every attempt including a correction, never exceed free buffer", async () => {
	for (const [remaining, count] of [
		[undefined, 0],
		[12, 0],
		[13, 1],
		[25, 2],
		[100, 2],
	] as const) {
		let calls = 0;
		const result = await generate(
			[{ level: "A2" }],
			remaining,
			10,
			async () => ++calls,
			() => false,
		);
		expect(calls).toBe(count);
		expect(result.accepted).toEqual([]);
	}
});
test("one correction, replacement and quota rejection", async () => {
	let calls = 0;
	const result = await generate(
		[{ level: "A2" }, { level: "B1" }],
		100,
		10,
		async () => ++calls,
		(n) => n === 3,
	);
	expect(result.accepted).toEqual([3]);
	expect(result.calls).toBe(3);
	await expect(
		generate(
			[{ level: "A2" }, { level: "B1" }],
			100,
			10,
			async () => {
				throw new Error("quota");
			},
			() => true,
		),
	).rejects.toThrow("quota");
});
test("deploy current approval once and restore previous revision on failed smoke test", async () => {
	const log: string[] = [];
	const ops = {
		current: async () => "b",
		live: async () => "a",
		publish: async (id: string) => {
			log.push(id);
		},
		healthy: async () => false,
	};
	await deploy("a", ops);
	await deploy("stale", ops);
	expect(log).toEqual([]);
	await expect(deploy("b", ops)).rejects.toThrow();
	expect(log).toEqual(["b", "a"]);
});

import { fresh, parseDraft, workers } from "../scripts/news/model.ts";

test("first run, bounded catch-up and future reports", () => {
	const now = "2027-03-15T10:00:00Z";
	expect(fresh("2027-03-14T09:00:00Z", now)).toBe(false);
	expect(fresh("2027-03-14T09:00:00Z", now, "2027-03-11T00:00:00Z")).toBe(true);
	expect(fresh("2027-03-12T09:00:00Z", now, "2027-03-11T00:00:00Z")).toBe(
		false,
	);
	expect(fresh("2027-03-15T12:00:00Z", now)).toBe(false);
});
test("untrusted drafts reject markup, invented figures, units and certainty", () => {
	const text = "Die Stadt plant 10 Kilometer.";
	const facts = [{ statement: text, certainty: "planned" }];
	const draft = { text };
	expect(parseDraft(JSON.stringify(draft), facts)).toEqual(text);
	expect(parseDraft(JSON.stringify({ text, B2: text }), facts)).toBeNull();
	for (const invalid of [
		"",
		"<b>plant</b>",
		"plant https://spam.invalid",
		"plant 10 Meter",
		"plant 11 Kilometer",
		"Die Stadt baut 10 Kilometer.",
	])
		expect(parseDraft(JSON.stringify({ text: invalid }), facts)).toBeNull();
});
test("untrusted drafts accept a school year such as 2027/28 but no other slash", () => {
	const facts = [
		{
			statement: "Anmeldung für das Kindergartenjahr 2027/28.",
			certainty: "confirmed",
		},
	];
	const ok = "Die Anmeldung gilt für das Kindergartenjahr 2027/28.";
	expect(parseDraft(JSON.stringify({ text: ok }), facts)).toBe(ok);
	for (const invalid of [
		"Die Anmeldung gilt für 2027/28 und/oder 2027.",
		"Die Anmeldung gilt für 2027/28/29.",
		"Die Anmeldung gilt für das Jahr 2027/ab.",
		"Die Anmeldung gilt für 2027/28 unter /pfad/datei.",
	])
		expect(parseDraft(JSON.stringify({ text: invalid }), facts)).toBeNull();
});
test("untrusted drafts treat 22:40 Uhr and 22.40 Uhr as the same time", () => {
	const facts = [
		{
			statement: "Die letzte Abfahrt ist um 22.40 Uhr.",
			certainty: "confirmed",
		},
	];
	const ok = "Die letzte Abfahrt ist um 22:40 Uhr.";
	expect(parseDraft(JSON.stringify({ text: ok }), facts)).toBe(ok);
	expect(
		parseDraft(
			JSON.stringify({ text: "Die letzte Abfahrt ist um 22:41 Uhr." }),
			facts,
		),
	).toBeNull();
	expect(
		parseDraft(
			JSON.stringify({ text: "Die letzte Abfahrt ist um 22:40." }),
			facts,
		),
	).toBeNull();
});
test("provider refuses redirects and quota errors without retry", async () => {
	let calls = 0;
	const provider = workers(
		"a".repeat(32),
		"mock",
		"@cf/vendor/model",
		async (_url, init) => {
			calls++;
			expect(init?.redirect).toBe("error");
			return new Response("", { status: 429 });
		},
	);
	await expect(provider("prompt")).rejects.toThrow();
	expect(calls).toBe(1);
});

import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { parse } from "yaml";

test("workflow separation and closed launch gates", () => {
	const path = ".github/workflows";
	const workflows = readdirSync(path).map((file) =>
		parse(readFileSync(`${path}/${file}`, "utf8")),
	);
	expect(workflows.flatMap((w) => w.on.schedule || [])).toEqual([
		{ cron: "17 6 * * *", timezone: "Europe/Berlin" },
	]);
	for (const workflow of workflows) {
		if (workflow.on.pull_request !== undefined) {
			expect(workflow.permissions).toEqual({ contents: "read" });
			expect(JSON.stringify(workflow)).not.toContain("secrets.");
		} else {
			expect(Object.values<{ if: string }>(workflow.jobs)[0].if).toContain(
				"vars.LAUNCH == 'approved'",
			);
		}
		for (const job of Object.values<{ steps?: { uses?: string }[] }>(
			workflow.jobs,
		))
			for (const step of job.steps || [])
				if (step.uses && !step.uses.startsWith("./"))
					expect(step.uses).toMatch(/@[a-f0-9]{40}$/);
	}
});
test("actual offline pipeline generates five single-level stories", () => {
	const report = JSON.parse(
		execFileSync(process.execPath, ["scripts/pipeline.ts"], {
			encoding: "utf8",
		}),
	);
	expect(report.model).toBe("simulation");
	expect(report.articles).toHaveLength(5);
	expect(report.articles.map((a: { level: string }) => a.level)).toEqual([
		"A2",
		"A2",
		"B1",
		"B1",
		"B2",
	]);
	expect(
		report.articles.every((a: { words: number }) => Number.isInteger(a.words)),
	).toBe(true);
});
test("skip filled levels before spending quota and replace failed stories", async () => {
	const input = ["B2", "B2", "A2", "A2", "A2", "A2", "B1", "B1"] as const;
	const result = await generate(
		input.map((level, i) => ({ level, i })),
		100,
		10,
		async (a) => a.i,
		(i) => i !== 2,
	);
	expect(result.accepted).toEqual([0, 3, 4, 6, 7]);
	expect(result.calls).toBe(7);
});

import { readFeed } from "../scripts/news/feed.ts";

test("feed adapter checks rights before fetch and rejects redirects, oversized and out-of-scope documents", async () => {
	const url = "https://news.invalid/feed";
	const feed = { url, sourceId: "test", articlePath: "/articles/" };
	const source = {
		...parse(
			readFileSync("tests/fixtures/demo/sources/musterblatt.md", "utf8").split(
				"---",
			)[1],
		),
		sourceId: "test",
		checkedAt: today,
		reviewBy: today,
		allowedHosts: ["news.invalid"],
	};
	const packet = parse(
		readFileSync(
			"tests/fixtures/demo/news/2026/12/2026-12-20-ein-bus-fuer-den-markt.md",
			"utf8",
		).split("---")[1],
	);
	packet.sources[0].sourceId = "test";
	packet.facts[0].sourceId = "test";
	packet.sources[0].url = "https://news.invalid/articles/item";
	packet.sources[0].licenseUrl = "https://news.invalid/license";
	let calls = 0;
	const send: typeof fetch = async (_, init) => {
		calls++;
		expect(init?.redirect).toBe("error");
		return Response.json([packet]);
	};
	expect(
		await readFeed(feed, { ...source, state: "candidate" }, today, send),
	).toEqual([]);
	expect(calls).toBe(0);
	expect(await readFeed(feed, source, today, send)).toHaveLength(1);
	packet.sources[0].url = "https://news.invalid/articles/../private";
	expect(await readFeed(feed, source, today, send)).toEqual([]);
	expect(
		await readFeed(feed, source, today, async () => Response.redirect(url)),
	).toEqual([]);
	expect(
		await readFeed(feed, source, today, async () =>
			Response.json(["x".repeat(300000)]),
		),
	).toEqual([]);
});

import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { loadContent } from "../src/lib/content.ts";

test("a mocked production run writes only one edition in an isolated checkout and skips reruns", () => {
	const temp = mkdtempSync(join(tmpdir(), "editorial-"));
	try {
		const fixture = "tests/fixtures/demo";
		const content = join(temp, "content");
		for (const dir of ["sources", "news", "editions"])
			mkdirSync(join(content, dir), { recursive: true });
		cpSync(`${fixture}/vocabulary`, join(content, "vocabulary"), {
			recursive: true,
		});
		const source = readFileSync(`${fixture}/sources/musterblatt.md`, "utf8")
			.replaceAll("musterblatt", "feed")
			.replace("2025-12-01", "2026-12-01");
		writeFileSync(join(content, "sources/feed.md"), source);
		const story = loadContent(fixture)[0].articles[0];
		const packet = parse(
			readFileSync(`${fixture}/news/2026/12/${story.id}.md`, "utf8")
				.split("---")[1]
				.replaceAll("musterblatt", "feed"),
		);
		const modelReply = {
			success: true,
			result: {
				response: story.text,
				usage: { prompt_tokens: 2, completion_tokens: 3, neurons: 5 },
			},
		};
		const mock = join(temp, "mock.mjs");
		const options = {
			cwd: temp,
			encoding: "utf8" as const,
			env: {
				GITHUB_REF: "refs/heads/main",
				LAUNCH: "approved",
				STARTED_AT: "2026-12-20T08:00:00Z",
				ACCOUNT: "a".repeat(32),
				MODEL: "@cf/mock/model",
				AI_TOKEN: "simulation",
				QUOTA_DATE: "2026-12-20",
				FREE_REMAINING: "100",
				CALL_CEILING: "20",
				FEEDS: JSON.stringify([
					{
						url: "https://feed.invalid/feed",
						sourceId: "feed",
						articlePath: "/articles/",
					},
				]),
			},
		};
		packet.sources[0].url = "https://feed.invalid/articles/story";
		writeFileSync(
			mock,
			`globalThis.fetch = async (url)=>Response.json(url==="https://feed.invalid/feed"?${JSON.stringify([packet])}:${JSON.stringify(modelReply)});`,
		);
		const args = ["--import", mock, resolve("scripts/pipeline.ts"), "--live"];
		const validMock = readFileSync(mock, "utf8");
		writeFileSync(mock, validMock.replace(',"neurons":5', ""));
		expect(() =>
			execFileSync(process.execPath, args, { ...options, stdio: "pipe" }),
		).toThrow();
		writeFileSync(mock, validMock);
		expect(
			JSON.parse(execFileSync(process.execPath, args, options)).calls,
		).toBe(1);
		expect(loadContent(content)[0].articles).toHaveLength(1);
		expect(execFileSync(process.execPath, args, options)).toBe("");
	} finally {
		rmSync(temp, { recursive: true, force: true });
	}
});

import { termOccurrence } from "../src/lib/content.ts";

test("draft vocabulary counts standalone words only", () => {
	const text = "Uferbank und Bank-Karte. Bank am Markt.";
	expect(termOccurrence(text, { surface: "Bank", occurrence: 1 })?.index).toBe(
		text.lastIndexOf("Bank"),
	);
	expect(
		termOccurrence(text, { surface: "Bank", occurrence: 2 }),
	).toBeUndefined();
});

test("Workers AI accepts decoded JSON and reports measured Neurons", async () => {
	const result = {
		response: { text: "Der Bus kommt." },
		usage: { prompt_tokens: 296, completion_tokens: 75, neurons: 23.254 },
	};
	const provider = workers(
		"a".repeat(32),
		"mock",
		"@cf/vendor/model",
		async () => Response.json({ success: true, result }),
	);
	expect(await provider("prompt")).toEqual({
		raw: JSON.stringify(result.response),
		input: 296,
		output: 75,
		neurons: 23.254,
	});
	result.usage.neurons = -1;
	await expect(provider("prompt")).rejects.toThrow("Verbrauch unbekannt");
});
test("German punctuation and clock times survive while URI schemes stay blocked", () => {
	const text = "Es gibt zwei Strecken: Die kurze Strecke beginnt um 10:30 Uhr.";
	const facts = [{ statement: text, certainty: "confirmed" }];
	expect(parseDraft(JSON.stringify({ text }), facts)).toBe(text);
	for (const value of [
		"javascript: alert(0)",
		"mailto:test@example.org",
		"data: text",
		"ftp://example.org",
	]) {
		expect(parseDraft(JSON.stringify({ text: value }), facts)).toBeNull();
	}
});
