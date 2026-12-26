import { expect, test } from "vitest";
import { PROMPT_BYTES } from "../scripts/news/budget.ts";
import { sentencesOf } from "../scripts/news/sentence-claims.ts";
import { largestPrompt, stagedDraft } from "../scripts/news/staged.ts";

const notice =
	"Das Freibad Lindenau schließt am 14. September 2026 für die Saison. Danach ist die Kasse nur samstags von 10 bis 12 Uhr geöffnet. Bereits gekaufte Zehnerkarten gelten weiter. Ob das Bad im Winter öffnet, ist noch nicht entschieden.";
const facts = [
	{
		id: "f1",
		statement: "Das Freibad schließt am 14. September 2026 für die Saison.",
		span: "schließt am 14. September 2026 für die Saison",
		modality: "confirmed",
	},
	{
		id: "f2",
		statement: "Danach ist die Kasse nur samstags von 10 bis 12 Uhr geöffnet.",
		span: "die Kasse nur samstags von 10 bis 12 Uhr geöffnet",
		modality: "restriction",
	},
	{
		id: "f3",
		statement: "Bereits gekaufte Zehnerkarten gelten weiter.",
		span: "Bereits gekaufte Zehnerkarten gelten weiter",
		modality: "unchanged",
	},
	{
		id: "f4",
		statement: "Ob das Bad im Winter öffnet, ist noch nicht entschieden.",
		span: "Ob das Bad im Winter öffnet, ist noch nicht entschieden",
		modality: "caveat",
	},
];
const text =
	"Das Freibad Lindenau schließt am 14. September 2026. Dann ist die Saison zu Ende. Viele Familien waren im Sommer jeden Tag dort.\n\nDie Kasse bleibt aber offen. Sie ist nur samstags von 10 bis 12 Uhr geöffnet. Bereits gekaufte Zehnerkarten gelten weiter. Man kann sie also später benutzen.\n\nOb das Bad im Winter öffnet, ist noch nicht entschieden. Das wissen wir später.";
const terms = [
	["Saison", "Die Zeit im Jahr, in der etwas geöffnet ist."],
	["Zehnerkarten", "Karten, mit denen man zehnmal hineinkommt."],
	["samstags", "An jedem Samstag."],
	["geöffnet", "Man kann hineingehen."],
	["entschieden", "Eine Wahl ist gemacht und fest."],
].map(([surface, definition]) => ({
	surface,
	definition,
	examples: [
		`${surface} ist ein Wort, das ich heute lerne.`,
		`Ich schreibe ${surface} in mein Heft.`,
	],
}));
const spans: Record<string, string> = {
	"Das Freibad Lindenau schließt am 14. September 2026.":
		"Freibad Lindenau schließt am 14. September 2026",
	"Dann ist die Saison zu Ende.": "für die Saison",
	"Viele Familien waren im Sommer jeden Tag dort.": "für die Saison",
	"Die Kasse bleibt aber offen.":
		"die Kasse nur samstags von 10 bis 12 Uhr geöffnet",
	"Sie ist nur samstags von 10 bis 12 Uhr geöffnet.":
		"die Kasse nur samstags von 10 bis 12 Uhr geöffnet",
	"Bereits gekaufte Zehnerkarten gelten weiter.":
		"Bereits gekaufte Zehnerkarten gelten weiter",
	"Man kann sie also später benutzen.": "gelten weiter",
	"Das wissen wir später.": "noch nicht entschieden",
	"Ob das Bad im Winter öffnet, ist noch nicht entschieden.":
		"Ob das Bad im Winter öffnet, ist noch nicht entschieden",
};
const claimsFor = (draft: string) =>
	JSON.stringify({
		claims: sentencesOf(draft).map((sentence) => ({
			sentence,
			span: spans[sentence] ?? "",
		})),
	});

type Reply = string | ((prompt: string) => string);
function scripted(queues: Record<string, Reply[]>) {
	const calls: string[] = [];
	const ask = async (stage: string, prompt: string) => {
		calls.push(stage);
		const reply = queues[stage]?.shift();
		if (reply === undefined) throw new Error(`no scripted reply for ${stage}`);
		return typeof reply === "function" ? reply(prompt) : reply;
	};
	return { ask, calls };
}
const good = () => ({
	facts: [JSON.stringify({ facts })],
	draft: [JSON.stringify({ text })],
	headline: [
		JSON.stringify({
			titles: [
				"Freibad schließt am 14. September, Winteröffnung noch nicht entschieden",
				"Freibad Lindenau macht zu",
			],
		}),
	],
	terms: [JSON.stringify({ terms })],
	claims: [() => claimsFor(text)] as Reply[],
});

test("one pass with clean replies costs one call per stage and needs no human", async () => {
	const s = scripted(good());
	const r = await stagedDraft(s.ask, { notice, level: "A2" });
	expect(r.open).toEqual([]);
	expect(r.status).toBe("ok");
	expect(s.calls).toEqual(["facts", "draft", "headline", "terms", "claims"]);
	expect(r.text).toBe(text);
	expect(r.title).toContain("14. September");
	expect(r.terms).toHaveLength(5);
	expect(r.claimIssues).toEqual([]);
});
test("a fact list that fails the gate is sent back once with the issues", async () => {
	const bad = JSON.stringify({ facts: facts.slice(0, 2) });
	const q = good();
	q.facts = [bad, JSON.stringify({ facts })];
	const s = scripted(q);
	const r = await stagedDraft(s.ask, { notice, level: "A2" });
	expect(s.calls.filter((c) => c === "facts")).toHaveLength(2);
	expect(r.status).toBe("ok");
});
test("empty facts stop the run instead of drafting from nothing", async () => {
	const empty = JSON.stringify({ facts: [] });
	const s = scripted({ facts: [empty, empty] });
	const r = await stagedDraft(s.ask, { notice, level: "A2" });
	expect(s.calls).toEqual(["facts", "facts"]);
	expect(r.status).toBe("needs human");
	expect(r.text).toBe("");
});
test("a draft outside the word range gets one repair", async () => {
	const q = good();
	q.draft = [
		JSON.stringify({ text: "Das Freibad schließt." }),
		JSON.stringify({ text }),
	];
	const s = scripted(q);
	const r = await stagedDraft(s.ask, { notice, level: "A2" });
	expect(s.calls.filter((c) => c === "draft")).toHaveLength(2);
	expect(r.status).toBe("ok");
});
test("a draft that stays out of range is reported, not hidden", async () => {
	const q = good();
	const short = JSON.stringify({ text: "Das Freibad schließt." });
	q.draft = [short, short];
	q.terms = [q.terms[0], q.terms[0]];
	const r = await stagedDraft(scripted(q).ask, { notice, level: "A2" });
	expect(r.status).toBe("needs human");
	expect(r.open.join()).toContain("Wörter");
});
test("fenced and mis-bracketed model JSON is mended before use", async () => {
	const q = good();
	q.terms = [`\`\`\`json\n${JSON.stringify({ terms }).slice(0, -1)}\n\`\`\``];
	const r = await stagedDraft(scripted(q).ask, { notice, level: "A2" });
	expect(r.terms).toHaveLength(5);
});
test("a leading comma in an example and a missing full stop are mended without a call", async () => {
	const q = good();
	const rough = terms.map((t, i) =>
		i === 0
			? {
					...t,
					definition: t.definition.slice(0, -1),
					examples: [t.examples[0], `, ${t.examples[1].toLowerCase()}`],
				}
			: t,
	);
	q.terms = [JSON.stringify({ terms: rough })];
	const s = scripted(q);
	const r = await stagedDraft(s.ask, { notice, level: "A2" });
	expect(s.calls.filter((c) => c === "terms")).toHaveLength(1);
	expect(r.terms[0].definition.endsWith(".")).toBe(true);
	expect(r.terms[0].examples[1].startsWith("Ich schreibe")).toBe(true);
});
test("a sentence without evidence is reported apart and is not an open point", async () => {
	const q = good();
	const extra = `${text} Die Stadt baut ein neues Bad.`;
	q.draft = [JSON.stringify({ text: extra })];
	q.claims = [() => claimsFor(extra)];
	const r = await stagedDraft(scripted(q).ask, { notice, level: "A2" });
	expect(r.claimIssues.join()).toContain("Satz ohne Beleg");
	expect(r.open.join()).not.toContain("Beleg");
	expect(r.status).toBe("ok");
});
test("too few learning words are an open point after one repair", async () => {
	const q = good();
	const few = JSON.stringify({ terms: terms.slice(0, 3) });
	q.terms = [few, few];
	const s = scripted(q);
	const r = await stagedDraft(s.ask, { notice, level: "A2" });
	expect(s.calls.filter((c) => c === "terms")).toHaveLength(2);
	expect(r.status).toBe("needs human");
	expect(r.open.join()).toContain("Lernwörter");
});
test("a draft that drops a limit of the notice is an open point", async () => {
	const q = good();
	const dropped = text.replace(
		"Sie ist nur samstags von 10 bis 12 Uhr geöffnet.",
		"Sie ist samstags von 10 bis 12 Uhr geöffnet.",
	);
	q.draft = [
		JSON.stringify({ text: dropped }),
		JSON.stringify({ text: dropped }),
	];
	q.claims = [() => claimsFor(dropped)];
	const r = await stagedDraft(scripted(q).ask, { notice, level: "A2" });
	expect(r.status).toBe("needs human");
	expect(r.open.join()).toContain("draft ·");
});
test("an empty draft after the repair stops the run before headline, terms and claims", async () => {
	const empty = JSON.stringify({ text: "" });
	const q = good();
	q.draft = [empty, empty];
	const s = scripted(q);
	const r = await stagedDraft(s.ask, { notice, level: "A2" });
	expect(s.calls).toEqual(["facts", "draft", "draft"]);
	expect(r.status).toBe("needs human");
	expect(r.open.join()).toContain("draft ·");
});
test("the largest prompt of a notice is known before any call is paid for", () => {
	expect(largestPrompt(notice, "A2")).toBeLessThanOrEqual(PROMPT_BYTES);
	expect(largestPrompt(notice.repeat(8), "A2")).toBeGreaterThan(PROMPT_BYTES);
	expect(largestPrompt(notice.repeat(3), "A2")).toBeGreaterThan(
		largestPrompt(notice, "A2"),
	);
});
