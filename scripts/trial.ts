import {
	appendFileSync,
	existsSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { loadContent } from "../src/lib/content.ts";
import { claimReport, claimTrial } from "./news/claims.ts";
import {
	comprehension,
	fieldTrial,
	summarizeTrial,
	type TrialOutcome,
} from "./news/comprehension.ts";
import { allocation, type Scenario, trial } from "./news/editorial.ts";
import { workers } from "./news/model.ts";
import { anchoredTrial, notesTrial, wordOverlap } from "./news/notes.ts";
import { structuredTrial } from "./news/structured.ts";

// Synthetic supporting details only. Never read a production or review edition.
const details: Record<string, string> = {
	"ein-bus-fuer-den-markt":
		"Jeden Samstag fährt der Bus am Haupteingang des Bahnhofs ab. Er hält unterwegs nicht. Am Markt ist der Halt vor der Post. Von dort fährt er zurück. Ein Ticket ist nicht nötig. Für Februar hat die Stadt noch nichts entschieden.",
	"baenke-am-fluss":
		"Auf jeder Bank können drei Personen sitzen. Die Stadt musste den Baum nach einem Sturm fällen. Er stand früher im Park. Die Werkstatt der Stadt hat aus dem Holz die Bänke gebaut. Der Weg ist wieder offen.",
	"ein-kino-im-park":
		"Der Filmclub hat den Antrag am Montag eingereicht. Die Stadt prüft noch den Lärmschutz. Im Mai will sie entscheiden. Die Leinwand soll am Teich stehen. Geplant sind Filme aus der Region. Jeder Film soll höchstens eine halbe Stunde dauern. Bei Regen soll die Vorstellung ausfallen. Einen Ersatztermin plant der Club nicht.",
	"eine-bank-zieht-um":
		"Jeder vereinbarte Termin bleibt zur gleichen Uhrzeit gültig. Eine neue Anmeldung ist nicht nötig. Die Bank informiert ihre Kunden per Brief. Der Eingang liegt neben der Bahnhofsbuchhandlung. Die Öffnungszeiten ändern sich nicht. Am Markt kann man weiterhin mit der Karte Geld abheben. Persönliche Gespräche sind dort ab Januar nicht mehr möglich.",
	"sport-am-markt":
		"Das Angebot steht allen offen. Eine Anmeldung ist nicht nötig. Der Verein bietet erstmals eine kurze Strecke an. Im Vorjahr gab es nur die lange Strecke. Beide Gruppen folgen dem Fluss bis zur alten Brücke. Dort biegt die kurze Strecke in die Gartenstraße ab. Die andere Gruppe läuft weiter bis zur Mühle und von dort durch den Stadtpark zurück. Jede Gruppe wird von einem Vereinsmitglied begleitet. Es gibt keine Zeitmessung und keine Rangliste. Die Teilnehmenden wählen die Strecke vor dem Start selbst. Kinder unter zwölf Jahren brauchen eine erwachsene Begleitperson. Der Verein stellt am Ziel Wasser bereit.",
};
const models = {
	large: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
	small: "@cf/meta/llama-3.1-8b-instruct",
};
const [, , size, mode] = process.argv;
if (
	(size !== "large" && size !== "small") ||
	![
		"empty",
		"reuse",
		"repair",
		"comprehension",
		"field",
		"structured",
		"guided",
		"notes",
		"anchored",
		"claims",
	].includes(mode) ||
	process.env.CI
)
	throw Error(
		"trial large|small empty|reuse|repair|comprehension|field|structured|guided|notes|anchored|claims",
	);
const model = models[size];
const day = process.env.TRIAL_UTC || "";
const remaining = process.env.TRIAL_REMAINING || "";
const budget = allocation(day, remaining, new Date());
const provider = workers(
	process.env.CF_ACCOUNT || "",
	process.env.WORKERS_AI_TOKEN || "",
	model,
);
const dir = ".review/trials";
mkdirSync(dir, { recursive: true });
const ledger = `${dir}/${day}.jsonl`;
const log = (event: object) =>
	appendFileSync(ledger, `${JSON.stringify(event)}\n`, { mode: 0o600 });
const lock = `${ledger}.lock`;
writeFileSync(lock, "", { flag: "wx" });
// Keep the lock on interruption or ambiguous usage until the operator reconciles it.
let spent = 0;
if (existsSync(ledger)) {
	for (const line of readFileSync(ledger, "utf8").trim().split("\n")) {
		const row = JSON.parse(line);
		if (row.remaining !== remaining || !Number.isFinite(row.delta))
			throw Error("Abrechnung");
		spent += row.delta;
	}
}
const run = Date.now();
const file = `${dir}/${run}-${size}-${mode}.jsonl`;
const record = (event: object) =>
	appendFileSync(file, `${JSON.stringify(event)}\n`, { mode: 0o600 });
const initial = spent;
const variants = {
	notes: notesTrial,
	anchored: anchoredTrial,
	claims: anchoredTrial,
	comprehension,
	field: fieldTrial,
	structured: structuredTrial,
	guided: structuredTrial.map((a) => ({ ...a, guided: true })),
};
const packets = Object.hasOwn(variants, mode)
	? variants[mode as keyof typeof variants]
	: undefined;
const stories = packets ?? loadContent("tests/fixtures/demo")[0].articles;
const outcomes: TrialOutcome[] = [];
for (const [index, a] of stories.entries()) {
	if (!packets) {
		if (!details[a.slug]) throw Error("Testdaten");
		a.facts[0].statement += ` ${details[a.slug]}`;
	}
	const scenario = packets
		? "empty"
		: mode === "repair" && index > 0
			? "empty"
			: (mode as Scenario);
	let drafts = 0,
		accepted = false;
	const ask = async (prompt: string) => {
		const { task } = JSON.parse(prompt);
		if (task === "draft" || task === "sentences") drafts++;
		if (task === "words" || task === "review") accepted = true;
		const reserve = 450;
		if (
			Buffer.byteLength(prompt) > 6500 ||
			spent + reserve > allocation(day, remaining, new Date())
		)
			throw Error("Budget");
		const event = { remaining, run, model, mode, id: a.id, task };
		log({ ...event, delta: reserve });
		const start = Date.now();
		const response = await provider(prompt, task);
		const { neurons } = response;
		const ms = Date.now() - start;
		const overlap =
			task === "draft"
				? wordOverlap(JSON.parse(response.raw).text, a)
				: undefined;
		record({ ...event, prompt, response, ms, overlap });
		if (neurons === undefined || neurons > reserve) throw Error("Verbrauch");
		log({ ...event, delta: neurons - reserve, neurons });
		spent += neurons;
		return response.raw;
	};
	const claimed =
		mode === "claims" ? await claimTrial(anchoredTrial[index], ask) : undefined;
	const result = claimed ?? (await trial(a, scenario, ask));
	outcomes.push({ drafts, accepted, status: result.status });
	record({ id: a.id, result });
	if (claimed)
		appendFileSync(
			file.replace(/\.jsonl$/u, ".txt"),
			claimReport(anchoredTrial[index], claimed),
			{ mode: 0o600 },
		);
	console.log(
		a.slug,
		result.status,
		"review" in result ? result.review?.issues : result.feedback,
		Math.round(spent - initial),
	);
}
console.log(summarizeTrial(outcomes));
console.log(file, spent - initial, spent, budget);

rmSync(lock);
