import { expect, test } from "vitest";
import {
	allocation,
	draftPrompt,
	glossary,
	problems,
	review,
	trial,
} from "../scripts/news/editorial.ts";
import { workers } from "../scripts/news/model.ts";
import { loadContent } from "../src/lib/content.ts";

const stories = loadContent("tests/fixtures/demo")[0].articles;
const a = stories[0];
const entries = a.terms.map(({ surface, definition, examples }) => ({
	surface,
	definition,
	examples,
}));
test("one level per draft, no dictionary clues in open drafting", () => {
	expect(
		new Set(stories.map((s) => JSON.parse(draftPrompt(s)).style)).size,
	).toBe(3);
	expect(JSON.parse(draftPrompt(a)).terms).toBeUndefined();
	expect(JSON.parse(draftPrompt(a, a.terms)).terms).toHaveLength(5);
	expect(draftPrompt(a, a.terms)).not.toContain(a.terms[0].definition);
});
test("reject padding, repeated sentences and unsupported quantities", () => {
	expect(problems(a.text, a)).toEqual([]);
	expect(problems("Der Bus fährt. Der Bus fährt!", a)).toContain(
		"Wiederholung",
	);
	expect(
		problems("Zusammenfassend lässt sich sagen, dass es gut ist.", a),
	).toContain("Floskel");
	expect(problems("Der Bus kostet 42 Euro.", a)).toContain(
		"Fakten oder Format",
	);
});
test("learning notes require five distinct words present in the draft and two different examples", () => {
	expect(glossary(JSON.stringify({ entries }), a.text)).toEqual(entries);
	for (const change of [
		{ surface: "Uferbankkarte" },
		{ examples: ["Ja.", "Ja."] },
		{ surface: entries[1].surface },
	]) {
		expect(
			glossary(
				JSON.stringify({
					entries: [{ ...entries[0], ...change }, ...entries.slice(1)],
				}),
				a.text,
			),
		).toBeNull();
	}
});
test("review must explicitly pass each dimension", () => {
	expect(review("{}")).toBe(false);
	expect(
		review(
			JSON.stringify({
				source: true,
				language: true,
				teaching: true,
				issues: ["Termin falsch"],
			}),
		),
	).toBe(false);
});
test("trial allocation expires at UTC midnight and cannot exceed free tier", () => {
	expect(allocation("2026-12-20", "10000", new Date("2026-12-20T23:59Z"))).toBe(
		8000,
	);
	for (const n of ["", "10001", "-1", "NaN"])
		expect(() => allocation("2026-12-20", n, new Date("2026-12-20"))).toThrow();
	expect(() =>
		allocation("2026-12-20", "9000", new Date("2026-12-21")),
	).toThrow();
});
test("correction is bounded and critic can hold structurally valid copy", async () => {
	const tasks: string[] = [];
	const result = await trial(a, "repair", async (prompt) => {
		const { task } = JSON.parse(prompt);
		tasks.push(task);
		return JSON.stringify(
			task === "draft"
				? { text: a.text }
				: task === "words"
					? { entries }
					: {
							source: false,
							language: true,
							teaching: true,
							issues: ["Widerspruch"],
						},
		);
	});
	expect(tasks).toEqual(["draft", "draft", "words", "review"]);
	expect(result.status).toBe("held");
});
test("reuse still checks exact matches and sends a fresh review", async () => {
	const tasks: string[] = [];
	const result = await trial(a, "reuse", async (prompt) => {
		const { task } = JSON.parse(prompt);
		tasks.push(task);
		return JSON.stringify(
			task === "draft"
				? { text: a.text }
				: { source: true, language: true, teaching: true, issues: [] },
		);
	});
	expect(tasks).toEqual(["draft", "review"]);
	expect(result.status).toBe("manual");
});
test("plain article text is wrapped locally without JSON constraints", async () => {
	const model = workers(
		"a".repeat(32),
		"mock",
		"@cf/vendor/model",
		async (_, opts) => {
			const body = JSON.parse(String(opts?.body));
			expect(body.response_format).toBeUndefined();
			return Response.json({
				success: true,
				result: {
					response: a.text,
					usage: { prompt_tokens: 2, completion_tokens: 3, neurons: 1 },
				},
			});
		},
	);
	expect(JSON.parse((await model(draftPrompt(a), "draft")).raw)).toEqual({
		text: a.text,
	});
});
test("request five to seven candidates and two examples from the provider", async () => {
	const model = workers(
		"a".repeat(32),
		"mock",
		"@cf/vendor/model",
		async (_, opts) => {
			const list = JSON.parse(String(opts?.body)).response_format.json_schema
				.properties.entries;
			expect(list.minItems).toBe(5);
			expect(list.maxItems).toBe(7);
			expect(list.items.properties.examples.maxItems).toBe(2);
			return Response.json({
				success: true,
				result: {
					response: { entries },
					usage: { prompt_tokens: 2, completion_tokens: 3, neurons: 1 },
				},
			});
		},
	);
	await model("test", "words");
});

import { execFileSync } from "node:child_process";
import {
	cpSync,
	existsSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

test("trial reserves before a failed call and blocks another run after lost metering", () => {
	const cwd = mkdtempSync(join(tmpdir(), "trial-"));
	try {
		cpSync("tests/fixtures/demo", join(cwd, "tests/fixtures/demo"), {
			recursive: true,
		});
		const mock = join(cwd, "mock.mjs");
		writeFileSync(
			mock,
			'globalThis.fetch=async()=>Response.json({success:true,result:{response:"Kurz.",usage:{prompt_tokens:2,completion_tokens:2}}});',
		);
		const day = new Date().toISOString().slice(0, 10);
		const ledger = join(cwd, ".review/trials", `${day}.jsonl`);
		const run = () =>
			execFileSync(
				process.execPath,
				["--import", mock, resolve("scripts/trial.ts"), "large", "empty"],
				{
					cwd,
					stdio: "pipe",
					env: {
						TRIAL_UTC: day,
						TRIAL_REMAINING: "1000",
						CF_ACCOUNT: "a".repeat(32),
						WORKERS_AI_TOKEN: "mock",
					},
				},
			);
		expect(run).toThrow();
		expect(run).toThrow();
		expect(JSON.parse(readFileSync(ledger, "utf8")).delta).toBe(450);
		expect(existsSync(`${ledger}.lock`)).toBe(true);
		expect(existsSync(join(cwd, "content"))).toBe(false);
	} finally {
		rmSync(cwd, { recursive: true, force: true });
	}
});
test("reject non-decimal quota formats", () => {
	expect(() =>
		allocation("2026-12-20", "1e4", new Date("2026-12-20")),
	).toThrow();
});

test("select exactly five attested words from up to seven candidates without guessing inflections", () => {
	const wrong = { ...entries[0], surface: "Flugzeug" };
	const candidates = [wrong, entries[0], ...entries];
	const select = (entries: unknown[]) =>
		glossary(JSON.stringify({ entries }), a.text);
	expect(select(candidates)).toEqual(entries);
	expect(select(candidates.slice(0, 6))).toBeNull();
	expect(select([...candidates, wrong])).toBeNull();
});
