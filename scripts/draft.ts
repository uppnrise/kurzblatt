import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { openBudget, RESERVE } from "./news/budget.ts";
import { type Draft, saveDraft } from "./news/drafts.ts";
import { workers } from "./news/model.ts";
import { parseNotices } from "./news/notices.ts";
import { stagedDraft } from "./news/staged.ts";

// pnpm draft <notices.md> [--out=<folder>] [--only=n1,n3]
// Turns notices into desk drafts with the Cloudflare free tier. It spends
// Neurons, so it needs the figure of the current UTC day from the dashboard:
//   TRIAL_UTC=YYYY-MM-DD TRIAL_REMAINING=<whole Neurons left> \
//   node --env-file=.env.local scripts/draft.ts notices.md
// Then read them with: pnpm desk:drafts <folder>
if (process.env.CI) throw Error("Nur lokal");
const [, , file, ...flags] = process.argv;
const flag = (name: string) =>
	flags.find((f) => f.startsWith(`--${name}=`))?.slice(name.length + 3);
if (!file || !existsSync(file))
	throw Error("draft <Belege.md> [--out=<Ordner>] [--only=n1,n2]");
const day = process.env.TRIAL_UTC ?? "";
const out =
	flag("out") ?? `.review/drafts/${basename(file, ".md")}-${day || "lokal"}`;
if (!out.startsWith(".review/"))
	throw Error("Entwürfe gehören in den ignorierten Ordner .review/.");
const only = flag("only")?.split(",");
const notices = parseNotices(readFileSync(file, "utf8")).filter(
	(n) => !only || only.includes(n.id),
);
const todo = notices.filter((n) => !existsSync(join(out, `${n.id}.json`)));
if (!todo.length) {
	console.log("Nichts zu tun: Alle Entwürfe liegen schon in", out);
	process.exit(0);
}
const budget = openBudget({
	dir: ".review/trials",
	day,
	remaining: process.env.TRIAL_REMAINING ?? "",
	mode: "draft",
});
const provider = workers(
	process.env.CF_ACCOUNT ?? "",
	process.env.WORKERS_AI_TOKEN ?? "",
	process.env.CF_MODEL ?? "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
);
const lines: string[] = [];
try {
	for (const n of todo) {
		const key = `${out}/${n.id}`;
		const result = await stagedDraft(
			async (stage, prompt) => {
				budget.reserve(key, stage);
				const r = await provider(
					prompt,
					stage === "draft" ? "draft" : undefined,
				);
				budget.settle(key, stage, r.neurons ?? RESERVE);
				return r.raw;
			},
			{ notice: n.notice, level: n.level },
		);
		const draft: Draft = {
			id: n.id,
			heading: n.heading,
			notice: n.notice,
			date: day,
			result,
		};
		saveDraft(out, draft);
		lines.push(
			`## ${n.id} ${n.heading}: ${result.status}`,
			...result.open.map((o) => `- ${o}`),
			...result.claimIssues.map((c) => `- Belegprüfung · ${c}`),
			"",
		);
		console.log(
			n.id,
			result.status,
			`${Math.round(budget.used())} Neurons bisher`,
		);
	}
} finally {
	budget.close();
	if (lines.length)
		writeFileSync(join(out, "report.md"), `${lines.join("\n")}\n`);
}
console.log(`Fertig. Lesen mit: pnpm desk:drafts ${out}`);
