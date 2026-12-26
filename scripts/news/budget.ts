import {
	appendFileSync,
	existsSync,
	mkdirSync,
	readFileSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { allocation } from "./editorial.ts";

// Neuron guard for live model calls. The figure of the day comes from the
// person running the tool (the dashboard), never from this code. Every call
// is reserved before it is sent and settled with the reported cost, so a
// crash leaves the reservation in the ledger. One run per day holds the lock.
// The limits of docs/publication.md: prompts up to 6,500 bytes and outputs up
// to 900 tokens. A byte is at most one token, so the worst case of one call is
// the whole prompt as input tokens plus the whole output, at the published
// rates for the selected model (Neurons per million tokens).
export const PROMPT_BYTES = 6500;
export const OUTPUT_TOKENS = 900;
const RATE = { input: 26668, output: 204805 };
export const worstCase = (bytes: number, tokens: number) =>
	Math.ceil((bytes * RATE.input + tokens * RATE.output) / 1e6);
export const RESERVE = 450;
export function openBudget(o: {
	dir: string;
	day: string;
	remaining: string;
	now?: () => Date;
	reserve?: number;
	mode?: string;
}) {
	const now = o.now ?? (() => new Date());
	const reserve = o.reserve ?? RESERVE;
	const ledger = join(o.dir, `${o.day}.jsonl`);
	const lock = `${ledger}.lock`;
	mkdirSync(o.dir, { recursive: true });
	const rows = existsSync(ledger)
		? readFileSync(ledger, "utf8")
				.trim()
				.split("\n")
				.filter(Boolean)
				.map((l) => JSON.parse(l))
		: [];
	// The first figure of the day stays the starting balance for every run.
	const start = rows[0]?.remaining ?? o.remaining;
	if (rows.some((r) => !Number.isFinite(r.delta)))
		throw Error("Ledger beschädigt: Zeile ohne Betrag.");
	const previous = rows.reduce((sum, r) => sum + r.delta, 0);
	const max = Math.min(
		allocation(o.day, start, now()) - previous,
		allocation(o.day, o.remaining, now()),
	);
	if (max < reserve) throw Error("Budget erschöpft");
	writeFileSync(lock, String(process.pid), { flag: "wx" });
	const run = now().getTime();
	let used = 0;
	let pending = false;
	const log = (key: string, task: string, delta: number, neurons?: number) =>
		appendFileSync(
			ledger,
			`${JSON.stringify({ remaining: start, run, mode: o.mode ?? "draft", id: key, task, delta, neurons })}\n`,
			{ mode: 0o600 },
		);
	return {
		reserve(key: string, stage: string) {
			if (used + reserve > max) throw Error("Budget erschöpft");
			if (now().toISOString().slice(0, 10) !== o.day)
				throw Error("UTC-Tageswechsel");
			log(key, stage, reserve);
			pending = true;
		},
		// Unknown or oversized usage is booked, then stops the run: the lock
		// stays until a person has compared the ledger with the dashboard.
		settle(key: string, stage: string, neurons?: number) {
			const known =
				typeof neurons === "number" && Number.isFinite(neurons) && neurons >= 0;
			const booked = known ? neurons : reserve;
			log(key, stage, booked - reserve, booked);
			used += booked;
			if (!known || booked > reserve) throw Error("Verbrauch");
			pending = false;
		},
		used: () => used,
		max: () => max,
		close() {
			if (!pending && existsSync(lock)) unlinkSync(lock);
		},
	};
}
