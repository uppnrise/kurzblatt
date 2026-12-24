import { z } from "zod";
import { termOccurrence, wordLimits } from "../../src/lib/content.ts";
import { evidenceIssues, learningWords } from "../../src/lib/fidelity.ts";
import { ruleCount, ruleFor } from "./claim-rules.ts";
import { finishArticle, problems } from "./editorial.ts";
import { claimVerdicts } from "./model.ts";
import type { anchoredTrial } from "./notes.ts";

type Packet = (typeof anchoredTrial)[number];
type Claim = {
	rule: ReturnType<typeof ruleFor>;
	id: string;
	factId: string;
	note: string;
	required: string[];
};
type Sentence = { id: string; text: string };
type Trace = {
	initial: Sentence[];
	final: Sentence[];
	passes: Record<string, string[]>[];
};
const sentenceSchema = z.strictObject({
	sentences: z.array(
		z.strictObject({ id: z.string(), text: z.string().trim().min(1).max(400) }),
	),
});
const verdictSchema = z.strictObject({
	checks: z.array(
		z.strictObject({ id: z.string(), issue: z.enum(claimVerdicts) }),
	),
});

// Each editorial note has a fixed position within its original fact.
export function claimPlan(a: Packet): Claim[] {
	const required = [
		...learningWords(a),
		...a.facts
			.filter((f) => a.factIds.includes(f.id))
			.flatMap((f) => f.officialNames ?? []),
	];
	const assigned = new Set<string>();
	return a.facts
		.filter((f) => a.factIds.includes(f.id))
		.flatMap((f) =>
			(a.notes[f.id] ?? []).map((note, i) => {
				const words = required.filter(
					(w) =>
						!assigned.has(w) &&
						termOccurrence(note, { surface: w, occurrence: 1 }),
				);
				const rule = ruleFor(a.slug, f.id, i);
				for (const w of rule?.required ?? [])
					if (required.includes(w) && !assigned.has(w) && !words.includes(w))
						words.push(w);
				for (const w of words) assigned.add(w);
				return {
					rule,
					id: `${f.id}.${i + 1}`,
					factId: f.id,
					note,
					required: words,
				};
			}),
		);
}
const figures = (value: string) =>
	(value.match(/\d+(?:[.,]\d+)*/gu) ?? []).sort().join("|");
export function localIssues(c: Claim, text: string, block: string[] = [text]) {
	if (!text) return ["Satz fehlt."];
	const issues: string[] = [];
	if (
		!text.endsWith(".") ||
		/[!?\n<>#{}]|\.(?!\d|$|\s+(?:Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\b)/u.test(
			text,
		)
	)
		issues.push("Genau einen Aussagesatz schreiben.");
	if (figures(text) !== figures(c.note))
		issues.push("Alle Zahlen dieser Notiz unverändert übernehmen.");
	for (const w of c.required)
		if (!termOccurrence(text, { surface: w, occurrence: 1 }))
			issues.push(`Wortlaut fehlt: ${w}`);
	if (
		!c.rule ||
		c.rule.must.some((pattern) => !pattern.test(text)) ||
		(c.rule.block && !c.rule.block.test(block.join(" "))) ||
		c.rule.avoid?.test(text)
	)
		issues.push(
			c.rule?.hint ??
				"Die Angabe ist unvollständig oder widersprüchlich. Alle Details der Notiz beachten.",
		);
	return issues;
}
function decode(raw: string) {
	try {
		return JSON.parse(raw);
	} catch {
		return null;
	}
}
function validIds(rows: { id: string }[], claims: Claim[]) {
	return (
		new Set(rows.map((r) => r.id)).size === rows.length &&
		rows.every((r) => claims.some((c) => c.id === r.id))
	);
}
export async function claimTrial(
	a: Packet,
	ask: (prompt: string) => Promise<string>,
) {
	const trace: Trace = { initial: [], final: [], passes: [] };
	const hold = (...feedback: string[]) => ({ status: "held", feedback, trace });
	const pre = evidenceIssues(a);
	if (pre.length) return hold(...pre);
	if (
		!a.factIds.length ||
		a.factIds.some(
			(id) =>
				!a.notes[id]?.length ||
				a.notes[id].length !== ruleCount(a.slug, id) ||
				a.notes[id].some((s) => !s.trim()) ||
				!a.facts.some((f) => f.id === id),
		)
	)
		return hold("Notizen fehlen");
	const plan = claimPlan(a);
	if (
		plan.some((c) => !c.rule) ||
		new Set(plan.map((c) => c.id)).size !== plan.length ||
		learningWords(a).some((w) => !plan.some((c) => c.required.includes(w)))
	)
		return hold("Prüfregel fehlt.");
	const [min, max] = wordLimits[a.level];
	let pending = plan;
	const byId = new Map<string, string>();
	for (let pass = 0; pass < 2; pass++) {
		const request = JSON.stringify({
			version: 10.1,
			task: "sentences",
			level: a.level,
			claims: pending.map(({ id, note, required }) => ({
				id,
				note,
				required,
				previous: byId.get(id),
				issues: trace.passes[0]?.[id],
				zahlen: figures(note).split("|").filter(Boolean),
			})),
			format: `Schreibe pro ID genau einen vollständigen deutschen Satz mit Punkt für Deutschlernende. Ziel etwa ${Math.round((min + max) / 2 / plan.length)} Wörter pro Satz. Gib sentences mit id und text zurück. Übernimm alle Angaben der jeweiligen Notiz, die Zahlen vollständig und required wortgetreu. Verwende Artikel vor Nomen, wo sie zum natürlichen Deutsch gehören. Nenne den Handelnden und das richtige Objekt. Erhalte den Bezug von „nur“, den Unterschied zwischen Ort und Ziel sowie die Bezugsgröße einer Schätzung. Erfinde keine Pflicht. Keine zusätzlichen Fakten oder Wertungen. Keine direkte Leseransprache. Kennzeichne jede geplante Maßnahme einzeln. Ein Ausdruck für Unsicherheit genügt. Kurze natürliche Sätze, aktive Verben. Nur die angeforderten IDs bearbeiten.`,
		});
		if (Buffer.byteLength(request) > 6500) return hold("Satzauftrag zu lang");
		const raw = await ask(request);
		const parsed = sentenceSchema.safeParse(decode(raw));
		if (
			!parsed.success ||
			!validIds(parsed.data.sentences, pending) ||
			!parsed.data.sentences.length
		)
			return hold("Ungültige Satzliste");
		for (const s of parsed.data.sentences) byId.set(s.id, s.text);
		trace.final = plan.map(({ id }) => ({ id, text: byId.get(id) ?? "" }));
		if (!pass) trace.initial = trace.final;
		const pairs = plan.map((c, i) => ({
			id: c.id,
			note: c.note,
			text: trace.final[i].text,
		}));
		const prompt = JSON.stringify({
			version: 10.1,
			task: "verify",
			pairs,
			format:
				"Vergleiche jeden Satz ausschließlich mit seiner Notiz. Gib checks mit genau einem Eintrag je id zurück. Für issue wähle OK bei korrekter Wiedergabe, Fehlt bei einer Auslassung, Falsch bei einem Widerspruch, Unbelegt bei einem Zusatz und Unklar bei Zweifeln. Verlange keine Angaben, die in der Notiz fehlen. Prüfe Auslassungen, unbelegte Behauptungen, Bedingungen, Zeiträume, Zahlen, Verneinungen, Handelnde, Pläne und Schätzungen. Ein leerer Satz ist ein Fehler.",
		});
		if (Buffer.byteLength(prompt) > 6500) return hold("Prüfung zu lang");
		const verdict = verdictSchema.safeParse(decode(await ask(prompt)));
		if (
			!verdict.success ||
			!validIds(verdict.data.checks, plan) ||
			verdict.data.checks.length !== plan.length
		)
			return hold("Unvollständige Satzprüfung");
		const issues: Record<string, string[]> = {};
		for (const c of plan) {
			const block = plan
				.filter((row) => row.factId === c.factId)
				.map((row) => byId.get(row.id) ?? "");
			const errors = localIssues(c, byId.get(c.id) ?? "", block);
			const issue = verdict.data.checks.find((r) => r.id === c.id)?.issue;
			if (issue && issue !== "OK") errors.push(issue);
			if (errors.length) issues[c.id] = errors;
		}
		const text = trace.final
			.map(
				(s, i) =>
					(i ? (plan[i].factId === plan[i - 1].factId ? " " : "\n\n") : "") +
					s.text,
			)
			.join("");
		const errors = problems(text, a);
		trace.passes.push(issues);
		pending = plan.filter((c) => issues[c.id]);
		if (!pending.length) {
			if (errors.length) return hold(...errors);
			return { ...(await finishArticle(a, text, ask)), trace };
		}
		if (pass)
			return hold(
				...errors,
				...Object.entries(issues).map(([id, e]) => `${id} · ${e.join(" ")}`),
			);
	}
	return hold("Prüfung offen");
}

export function claimReport(
	a: Packet,
	result: {
		trace: Trace;
		status: string;
		feedback?: string[];
		review?: { issues?: unknown };
		entries?: { surface: string; definition: string; examples: string[] }[];
	},
) {
	const { trace } = result;
	const lines = [
		`V10 · ${a.slug} · ${a.level} · ${result.status === "manual" ? "Zur Prüfung" : "Gesperrt"}`,
		"Fiktive Meldung · Keine Freigabe",
		...(result.feedback ?? []),
	];
	if (Array.isArray(result.review?.issues))
		lines.push(...result.review.issues.map(String));
	for (const f of a.facts.filter((f) => a.factIds.includes(f.id))) {
		lines.push("", `BELEG ${f.id} · ${f.statement}`);
		for (const c of claimPlan(a).filter((c) => c.factId === f.id)) {
			const before = trace.initial.find((s) => s.id === c.id)?.text;
			const after = trace.final.find((s) => s.id === c.id)?.text;
			lines.push("", `${c.id} · ${c.note}`);
			if (before !== after) lines.push(`Vorher · ${before || "Fehlt"}`);
			lines.push(`Satz · ${after || "Fehlt"}`);
			for (const [i, pass] of trace.passes.entries())
				if (pass[c.id])
					lines.push(`Prüfung ${i + 1} · ${pass[c.id].join(" ")}`);
		}
	}
	if (result.entries?.length) lines.push("", "WÖRTER");
	for (const e of result.entries ?? [])
		lines.push("", `${e.surface} · ${e.definition}`, ...e.examples);
	return `${lines.join("\n")}\n\n`;
}
