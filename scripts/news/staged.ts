import { countWords, wordLimits } from "../../src/lib/content.ts";
import { coverageIssues, headlineHints } from "../../src/lib/coverage.ts";
import { type ExtractedFact, factGate } from "./facts.ts";
import { mendJson } from "./json.ts";
import { mendEntry } from "./mend.ts";
import { parseDraft } from "./model.ts";
import { vocabularyChecks } from "./quality.ts";
import { claimGate, sentencesOf } from "./sentence-claims.ts";
import * as P from "./staged-prompts.ts";

// Staged generator: facts, draft, headline, terms, then a claim check. Each
// stage is gated offline and gets at most one repair call, so a clean run costs
// one call per stage. The result always needs an editor unless every gate is
// quiet; claim issues are reported next to it and never block.
export type Ask = (stage: string, prompt: string) => Promise<string>;
export type Level = P.Level;
export type StagedResult = {
	level: Level;
	title: string;
	text: string;
	terms: { surface: string; definition: string; examples: string[] }[];
	facts: ExtractedFact[];
	claims: { sentence: string; span: string }[] | null;
	claimIssues: string[];
	status: "ok" | "needs human";
	open: string[];
};

const STOP = new Set([
	"zwischen",
	"werden",
	"wurden",
	"worden",
	"geben",
	"diesem",
	"dieser",
	"diesen",
	"bleiben",
	"bleibt",
	"sowie",
	"jedoch",
	"dagegen",
	"deshalb",
	"danach",
	"dabei",
	"dafür",
	"dazu",
	"davor",
	"außerdem",
	"bereits",
	"weiter",
	"wieder",
]);
const CALENDAR =
	/^(?:Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember|Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag)$/u;

// Words of the draft that may become learning words. The model chooses among
// them; it never invents a surface form.
export function candidates(text: string) {
	const seen = new Set<string>();
	const out: string[] = [];
	for (const m of text.matchAll(/\p{L}{6,}/gu)) {
		const word = m[0];
		const key = word.toLowerCase();
		if (seen.has(key) || STOP.has(key) || CALENDAR.test(word)) continue;
		seen.add(key);
		out.push(word);
	}
	return out.slice(0, 30);
}

const evidence = (notice: string, title = "") =>
	({
		title,
		facts: [{ id: "n", statement: notice }],
		factIds: ["n"],
	}) as unknown as Parameters<typeof coverageIssues>[1];

export async function stagedDraft(
	ask: Ask,
	input: { notice: string; level: Level },
): Promise<StagedResult> {
	const { notice, level } = input;
	const open: string[] = [];
	const result: StagedResult = {
		level,
		title: "",
		text: "",
		terms: [],
		facts: [],
		claims: null,
		claimIssues: [],
		status: "needs human",
		open,
	};

	// 1 facts
	let facts: ExtractedFact[] | null = null;
	let issues: string[] = [];
	for (let attempt = 0; attempt < 2; attempt++) {
		const raw = await ask(
			"facts",
			attempt
				? P.factsRepair(notice, JSON.stringify(facts ?? []), issues)
				: P.factsPrompt(notice),
		);
		const j = mendJson(raw) as { facts?: unknown } | null;
		facts = Array.isArray(j?.facts)
			? (j.facts as Record<string, unknown>[])
					.filter(
						(f) =>
							f &&
							typeof f.statement === "string" &&
							typeof f.span === "string",
					)
					.map((f, i) => ({
						id: String(f.id ?? `f${i + 1}`),
						statement: f.statement as string,
						span: f.span as string,
						modality: String(f.modality),
					}))
			: null;
		issues = facts
			? factGate(notice, facts)
			: ["Antwort ist kein gültiges JSON mit facts."];
		if (!issues.length) break;
	}
	open.push(...issues.map((i) => `facts · ${i}`));
	result.facts = facts ?? [];
	if (!result.facts.length) return result;

	// 2 draft
	const [min, max] = wordLimits[level];
	const known = [{ statement: notice, certainty: "confirmed" }];
	const draftIssues = (text: string) => {
		const out: string[] = [];
		if (!parseDraft(JSON.stringify({ text }), known))
			out.push(
				"Text enthält unerlaubte Zeichen oder eine Zahl, die nicht im Beleg steht.",
			);
		const n = countWords(text);
		if (n < min || n > max)
			out.push(`${n} Wörter, benötigt werden ${min} bis ${max}`);
		out.push(...coverageIssues(text, evidence(notice)));
		return out;
	};
	let text = "";
	let dIssues: string[] = [];
	for (let attempt = 0; attempt < 2; attempt++) {
		const raw = await ask(
			"draft",
			attempt
				? P.draftRepair(level, result.facts, text, dIssues)
				: P.draftPrompt(level, result.facts),
		);
		text = (
			(mendJson(raw) as { text?: unknown } | null)?.text ?? ""
		).toString();
		text = text.trim();
		dIssues = draftIssues(text);
		if (!dIssues.length) break;
	}
	open.push(...dIssues.map((i) => `draft · ${i}`));
	result.text = text;
	// Nothing to title, explain or check: stop before spending three more stages.
	if (!text) return result;

	// 3 headline: two candidates, the one with fewer hints wins
	let title = "";
	let hIssues = ["keine Überschrift"];
	for (let attempt = 0; attempt < 2; attempt++) {
		const raw = await ask("headline", P.headlinePrompt(result.facts, text));
		const titles = (
			(mendJson(raw) as { titles?: unknown[] } | null)?.titles ?? []
		).filter((t): t is string => typeof t === "string" && !!t.trim());
		const scored = titles
			.map((t) => t.trim())
			.map((t) => ({
				t,
				h: [
					...headlineHints(evidence(notice, t)),
					...(countWords(t) > 14 ? ["zu lang"] : []),
				],
			}))
			.sort((a, b) => a.h.length - b.h.length || a.t.length - b.t.length);
		const best = scored[0];
		if (
			best &&
			(!title ||
				best.h.length < hIssues.length ||
				hIssues[0] === "keine Überschrift")
		) {
			title = best.t;
			hIssues = best.h;
		}
		if (title && !hIssues.length) break;
	}
	open.push(...hIssues.map((i) => `headline · ${i}`));
	result.title = title;

	// 4 terms
	const cands = candidates(text);
	const termIssues = (terms: StagedResult["terms"] | null) => {
		if (!terms) return ["Antwort ist kein gültiges JSON mit terms."];
		const out: string[] = [];
		if (terms.length < 5 || terms.length > 8)
			out.push(`${terms.length} Lernwörter, benötigt werden 5 bis 8`);
		for (const t of terms)
			if (!cands.includes(t.surface))
				out.push(`${t.surface} · steht nicht in der Kandidatenliste`);
		out.push(
			...vocabularyChecks(
				level,
				terms.map((t) => ({ ...t, occurrence: 1 })) as never,
				text,
			).errors,
		);
		return out;
	};
	const parseTerms = (raw: string) => {
		const j = mendJson(raw) as { terms?: unknown[] } | null;
		if (!Array.isArray(j?.terms)) return null;
		return (j.terms as Record<string, unknown>[])
			.filter(
				(t) =>
					t &&
					typeof t.surface === "string" &&
					typeof t.definition === "string" &&
					Array.isArray(t.examples) &&
					t.examples.length === 2 &&
					t.examples.every((e: unknown) => typeof e === "string"),
			)
			.map((t) => {
				const { definition, examples } = mendEntry({
					definition: t.definition as string,
					examples: t.examples as string[],
				});
				return { surface: t.surface as string, definition, examples };
			});
	};
	let terms: StagedResult["terms"] | null = null;
	let tIssues: string[] = [];
	for (let attempt = 0; attempt < 2; attempt++) {
		const raw = await ask(
			"terms",
			attempt
				? P.termsRepair(
						level,
						text,
						cands,
						JSON.stringify(terms ?? []),
						tIssues,
					)
				: P.termsPrompt(level, text, cands),
		);
		terms = parseTerms(raw);
		tIssues = termIssues(terms);
		if (!tIssues.length) break;
	}
	open.push(...tIssues.map((i) => `terms · ${i}`));
	result.terms = terms ?? [];

	// 5 claims: reported, never repaired and never blocking
	if (text) {
		const raw = await ask("claims", P.claimPrompt(notice, sentencesOf(text)));
		const c = (mendJson(raw) as { claims?: unknown[] } | null)?.claims;
		result.claims = Array.isArray(c)
			? (c as Record<string, unknown>[])
					.filter(
						(x) =>
							x && typeof x.sentence === "string" && typeof x.span === "string",
					)
					.map((x) => ({
						sentence: x.sentence as string,
						span: x.span as string,
					}))
			: null;
		result.claimIssues = result.claims
			? claimGate(notice, text, result.claims)
			: ["Antwort ist kein gültiges JSON mit claims."];
	}
	result.status = open.length ? "needs human" : "ok";
	return result;
}

// The biggest prompt a notice can cause, with worst-case previous output
// inside it. A notice that does not fit is refused before a Neuron is spent.
export function largestPrompt(notice: string, level: Level) {
	const [, max] = wordLimits[level];
	const fact = {
		id: "f1",
		statement: notice,
		span: notice,
		modality: "restriction",
	};
	const draft = "Wort ".repeat(max).trim();
	const cands = candidates(`${notice} ${draft}`);
	const prompts = [
		P.factsPrompt(notice),
		P.factsRepair(notice, JSON.stringify([fact]), ["Problem ".repeat(30)]),
		P.draftPrompt(level, [fact]),
		P.draftRepair(level, [fact], draft, ["Problem ".repeat(30)]),
		P.headlinePrompt([fact], draft),
		P.termsPrompt(level, draft, cands),
		P.termsRepair(level, draft, cands, "x".repeat(900), [
			"Problem ".repeat(30),
		]),
		P.claimPrompt(notice, sentencesOf(draft)),
	];
	return Math.max(...prompts.map((p) => Buffer.byteLength(p)));
}
