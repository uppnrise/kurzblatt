import { expect, test } from "vitest";
import {
	claimPlan,
	claimReport,
	claimTrial,
	localIssues,
} from "../scripts/news/claims.ts";
import { workers } from "../scripts/news/model.ts";
import { anchoredTrial } from "../scripts/news/notes.ts";

const a = anchoredTrial[0];
const good = [
	"Das Fundbüro in Kieseltal zieht um.",
	"Ab dem 4. Januar 2027 ist es im Rathaus.",
	"Der Eingang liegt am Brunnen.",
	"Das Büro ist im ersten Stock und es gibt einen Aufzug.",
	"Am alten Standort am Hafen bleibt nur ein Briefkasten.",
	"Dort kann man keine Sachen mehr abholen.",
	"Wer etwas verloren hat, kann im Rathaus danach fragen.",
	"Zum Abholen braucht man einen Ausweis.",
	"Ein Termin ist nicht nötig.",
];
const plan = () => claimPlan(a);
const sentences = () => plan().map(({ id }, i) => ({ id, text: good[i] }));
const verdict = (bad = "") =>
	JSON.stringify({
		checks: plan().map(({ id }) => ({
			id,
			issue: id === bad ? "Falsch" : "OK",
		})),
	});
test("each selected note has its own stable ID and omissions are detected", () => {
	for (const story of anchoredTrial) {
		const claims = claimPlan(story);
		expect(new Set(claims.map((c) => c.id)).size).toBe(
			Object.values(story.notes).flat().length,
		);
		expect(claims.map((c) => c.note)).toEqual(
			Object.values(story.notes).flat(),
		);
	}
	expect(plan()[7].id).toBe("f3.2");
	expect(
		localIssues(plan()[7], "Für Nachfragen braucht man einen Ausweis."),
	).not.toEqual([]);
	expect(
		localIssues(plan()[1], "Ab dem 5. Januar 2027 ist es im Rathaus."),
	).not.toEqual([]);
	expect(localIssues(plan()[1], good[1])).toEqual([]);
	expect(localIssues(plan()[1], `${good[1]} Das ist gut.`)).not.toEqual([]);
	expect(
		localIssues(
			claimPlan(anchoredTrial[2])[8],
			"Die Fähre fuhr nur bis zum Hafen.",
		),
	).not.toEqual([]);
});
test("only failed sentences may change and all claims are verified again", async () => {
	const tasks: string[] = [];
	const result = await claimTrial(a, async (raw) => {
		const p = JSON.parse(raw);
		tasks.push(p.task);
		if (p.task === "verify") return verdict();
		if (p.task === "sentences") {
			if (tasks.length === 1)
				return JSON.stringify({
					sentences: sentences().filter((s) => s.id !== "f3.2"),
				});
			expect(p.claims.map((c: { id: string }) => c.id)).toEqual(["f3.2"]);
			return JSON.stringify({ sentences: [sentences()[7]] });
		}
		expect(p.text.replace(/\s+/gu, " ")).toEqual(good.join(" "));
		return "{}";
	});
	expect(tasks).toEqual([
		"sentences",
		"verify",
		"sentences",
		"verify",
		"words",
	]);
	expect(result.trace.final.map((s) => s.text)).toEqual(good);
	expect(result.status).toBe("held");
});
test("reject edits to valid sentences and invalid verdicts", async () => {
	for (const invalid of ["extra", "incomplete", "stillWrong"]) {
		const tasks: string[] = [];
		const result = await claimTrial(a, async (raw) => {
			const p = JSON.parse(raw);
			tasks.push(p.task);
			if (p.task === "verify")
				return invalid === "incomplete" ? '{"checks":[]}' : verdict("f3.2");
			return JSON.stringify({
				sentences:
					tasks.length === 1 || invalid === "extra"
						? sentences()
						: [sentences()[7]],
			});
		});
		expect(result.status).toBe("held");
		expect(tasks).toHaveLength(
			{ extra: 3, incomplete: 2, stillWrong: 4 }[
				invalid as "extra" | "incomplete" | "stillWrong"
			],
		);
	}
});

test("provider schema requests exactly one row per supplied ID even for a single repair", async () => {
	for (const task of ["sentences", "verify"] as const) {
		for (const count of [1, 9]) {
			const model = workers(
				"a".repeat(32),
				"mock",
				"@cf/vendor/model",
				async (_, opts) => {
					const fields = JSON.parse(String(opts?.body)).response_format
						.json_schema.properties;
					expect(
						fields[task === "verify" ? "checks" : "sentences"],
					).toMatchObject({ minItems: count, maxItems: count });
					if (task === "verify")
						expect(fields.checks.items.properties.issue.enum).toContain("OK");
					return Response.json({
						success: true,
						result: {
							response: {},
							usage: { prompt_tokens: 2, completion_tokens: 3, neurons: 1 },
						},
					});
				},
			);
			await model(
				JSON.stringify({
					[task === "verify" ? "pairs" : "claims"]: plan().slice(0, count),
				}),
				task,
			);
		}
	}
});

test("every evidence slot has a local check and mandatory vocabulary is allocated", () => {
	for (const a of anchoredTrial) {
		const plan = claimPlan(a);
		for (const c of plan)
			expect(localIssues(c, "Es gibt Neuigkeiten."), c.id).not.toEqual([]);
		expect(plan.flatMap((c) => c.required)).toEqual(
			expect.arrayContaining(a.facts.flatMap((f) => f.learningWords ?? [])),
		);
	}
	expect(localIssues(plan()[0], "Das Fundbüro ist in Kieseltal.")).not.toEqual(
		[],
	);
	expect(
		localIssues(plan()[7], "Zum Abholen braucht man keinen Ausweis."),
	).not.toEqual([]);
	expect(
		localIssues(
			claimPlan(anchoredTrial[3])[5],
			"Die Ernte 2027 betrug 810 Tonnen.",
		),
	).not.toEqual([]);
	expect(
		localIssues(
			claimPlan(anchoredTrial[4])[0],
			"Die Werkstatt heißt Technik im Viertel.",
		),
	).not.toEqual([]);
});

test("explicit clean verdicts do not trigger a rewrite and the final vocabulary review still runs", async () => {
	const tasks: string[] = [];
	const result = await claimTrial(a, async (raw) => {
		const p = JSON.parse(raw);
		tasks.push(p.task);
		if (p.task === "sentences")
			return JSON.stringify({ sentences: sentences() });
		if (p.task === "verify")
			return JSON.stringify({
				checks: plan().map(({ id }) => ({ id, issue: "OK" })),
			});
		if (p.task === "words")
			return JSON.stringify({
				entries: [
					"Fundbüro",
					"Ausweis",
					"Rathaus",
					"Briefkasten",
					"Brunnen",
				].map((surface) => ({
					surface,
					definition: "Übung",
					examples: ["Ein Satz.", "Noch ein Satz."],
				})),
			});
		return JSON.stringify({
			source: true,
			language: true,
			teaching: false,
			issues: ["Beispiel unklar"],
		});
	});
	expect(tasks).toEqual(["sentences", "verify", "words", "review"]);
	expect(result.status).toBe("held");
});
test("reject duplicate IDs and stale notes before any further calls", async () => {
	let calls = 0;
	const ask = async () => {
		calls++;
		return JSON.stringify({ sentences: [sentences()[0], sentences()[0]] });
	};
	expect((await claimTrial(a, ask)).status).toBe("held");
	expect(
		(
			await claimTrial(
				{ ...a, notes: { ...a.notes, f1: a.notes.f1.slice(1) } },
				ask,
			)
		).status,
	).toBe("held");
	expect(calls).toBe(1);
});

test("review report links changes to evidence and keeps private inputs out", () => {
	const final = sentences();
	const initial = sentences();
	initial[7].text = "Man braucht einen Ausweis.";
	const report = claimReport(
		{ ...a, ...{ note: "privat" } },
		{
			status: "held",
			feedback: ["Prüfen"],
			trace: { initial, final, passes: [{ "f3.2": ["Zuordnung"] }, {}] },
		},
	);
	expect(report).toContain("f3.2");
	expect(report).toContain("Ausweis zum Abholen");
	expect(report).toContain("Man braucht einen Ausweis.");
	expect(report).toContain(good[7]);
	expect(report).toContain("Zuordnung");
	expect(report).not.toContain("privat");
	expect(report).toContain("Gesperrt");
});
test("distinguish a local move from a move into town", () => {
	expect(
		localIssues(plan()[0], "Das Fundbüro zieht nach Kieseltal um."),
	).not.toEqual([]);
	expect(localIssues(plan()[0], good[0])).toEqual([]);
});

test("an adjacent sentence can name the course only in the same source block", () => {
	const c = claimPlan(anchoredTrial[1])[0];
	const sentence = "Kinder backen Brot in der Mühle von Lindental.";
	expect(
		localIssues(c, sentence, [sentence, "Der Kurs beginnt am Morgen."]),
	).toEqual([]);
	expect(
		localIssues(c, sentence, [sentence, "Es geht am Morgen los."]),
	).not.toEqual([]);
	expect(
		localIssues(plan()[7], "Für Nachfragen ist ein Ausweis nötig.", [
			"Zum Abholen braucht man einen Ausweis.",
		]),
	).not.toEqual([]);
});

test("hold a short article instead of rewriting verified sentences for length alone", async () => {
	const tasks: string[] = [];
	const compact = [
		"Das Fundbüro in Kieseltal zieht um.",
		"Ab 4. Januar 2027 im Rathaus.",
		"Der Eingang liegt am Brunnen.",
		"Im ersten Stock gibt es einen Aufzug.",
		"Am Hafen bleibt nur ein Briefkasten.",
		"Keine Sachen mehr abholen.",
		"Bei verlorenen Sachen im Rathaus fragen.",
		"Ausweis zum Abholen.",
		"Kein Termin nötig.",
	];

	const result = await claimTrial(a, async (raw) => {
		const { task } = JSON.parse(raw);
		tasks.push(task);
		if (task === "verify") return verdict();
		return JSON.stringify({
			sentences: sentences().map((s, i) => ({ ...s, text: compact[i] })),
		});
	});
	expect(result.status).toBe("held");
	expect(tasks).toEqual(["sentences", "verify"]);
	expect(result.feedback?.join()).toContain("Wörter");
});

test("the parent registers the child, not themselves", () => {
	const c = claimPlan(anchoredTrial[1])[7];
	expect(
		localIssues(
			c,
			"Die Eltern müssen sich bis zum 12. Januar 2027 telefonisch anmelden.",
		),
	).not.toEqual([]);
	expect(
		localIssues(
			c,
			"Die Eltern melden ihre Kinder bis zum 12. Januar 2027 telefonisch an.",
		),
	).toEqual([]);
});
test("only limits the old route, not who may board", () => {
	const c = claimPlan(anchoredTrial[2])[8];
	expect(
		localIssues(c, "Das Boot war nur für Fußgänger und fuhr bis zum Hafen."),
	).not.toEqual([]);
	expect(
		localIssues(c, "Das Boot für Fußgänger fuhr nur bis zum Hafen."),
	).toEqual([]);
});
