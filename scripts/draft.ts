import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { OUTPUT_TOKENS, openBudget, PROMPT_BYTES } from "./news/budget.ts";
import {
	type Draft,
	insideReview,
	pendingNotices,
	saveDraft,
} from "./news/drafts.ts";
import { workers } from "./news/model.ts";
import { parseNotices } from "./news/notices.ts";
import { largestPrompt, stagedDraft } from "./news/staged.ts";

// pnpm draft <notices.md> [--out=<folder under .review/>] [--only=n1,n3]
// Turns notices into desk drafts with the Cloudflare free tier. It spends
// Neurons, so it needs the figure of the current UTC day from the dashboard:
//   TRIAL_UTC=YYYY-MM-DD TRIAL_REMAINING=<whole Neurons left> \
//   node --env-file=.env.local scripts/draft.ts .review/notices.md
// Then read them with: pnpm desk:drafts <folder>
// Only send notices whose source allows processing by an AI service.
if (process.env.CI) throw Error("Nur lokal");
const root = fileURLToPath(new URL("../", import.meta.url));
const [, , file, ...flags] = process.argv;
const flag = (name: string) =>
	flags.find((f) => f.startsWith(`--${name}=`))?.slice(name.length + 3);
if (!file || !existsSync(file))
	throw Error("draft <Belege.md> [--out=<Ordner>] [--only=n1,n2]");
const day = process.env.TRIAL_UTC ?? "";
const out = insideReview(
	root,
	flag("out") ?? `.review/drafts/${basename(file, ".md")}-${day || "lokal"}`,
);
const only = flag("only")?.split(",");
const notices = parseNotices(readFileSync(file, "utf8")).filter(
	(n) => !only || only.includes(n.id),
);
// Everything that can be refused offline is refused before a lock or a call.
for (const n of notices) {
	const size = largestPrompt(n.notice, n.level);
	if (size > PROMPT_BYTES)
		throw Error(
			`${n.id} · Beleg zu lang: ein Aufruf bräuchte ${size} Bytes, erlaubt sind ${PROMPT_BYTES}. Beleg kürzen oder teilen.`,
		);
}
const todo = pendingNotices(notices, out);
if (!todo.length) {
	console.log("Nichts zu tun: Alle Entwürfe liegen schon in", out);
	process.exit(0);
}
const provider = workers(
	process.env.CF_ACCOUNT ?? "",
	process.env.WORKERS_AI_TOKEN ?? "",
	process.env.CF_MODEL ?? "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
	fetch,
	{ bytes: PROMPT_BYTES, tokens: OUTPUT_TOKENS },
);
const budget = openBudget({
	dir: join(root, ".review/trials"),
	day,
	remaining: process.env.TRIAL_REMAINING ?? "",
	mode: "draft",
});
const lines: string[] = [];
let failed = false;
try {
	for (const n of todo) {
		const key = `${relative(root, out)}/${n.id}`;
		try {
			const result = await stagedDraft(
				async (stage, prompt) => {
					budget.reserve(key, stage);
					const r = await provider(
						prompt,
						stage === "draft" ? "draft" : undefined,
					);
					budget.settle(key, stage, r.neurons);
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
		} catch (error) {
			// Budget, day change and usage errors end the whole run. Anything
			// else costs only this notice: no draft is saved, so a resume retries it.
			const message = error instanceof Error ? error.message : String(error);
			if (/^(Budget|UTC|Verbrauch)/u.test(message)) throw error;
			failed = true;
			lines.push(`## ${n.id} ${n.heading}: Fehler`, `- ${message}`, "");
			console.error(n.id, "Fehler:", message);
		}
	}
} finally {
	budget.close();
	if (lines.length)
		writeFileSync(join(out, "report.md"), `${lines.join("\n")}\n`, {
			mode: 0o600,
			flag: "a",
		});
}
console.log(`Fertig. Lesen mit: pnpm desk:drafts ${relative(root, out)}`);
if (failed) process.exitCode = 1;
