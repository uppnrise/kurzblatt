import { existsSync } from "node:fs";
import { loadContent, loadSources } from "../src/lib/content.ts";
import { dailyDate } from "./desk/options.ts";
import { server } from "./desk/server.ts";
import { desk } from "./desk/store.ts";
import { headlines } from "./news/destatis.ts";
import { research } from "./news/eurostat.ts";

if (process.env.KURZBLATT_RELEASE === "1" || process.env.CI)
	throw Error("Nur lokal");
const date = dailyDate(process.argv.slice(2));
const daily = !!date || process.argv.includes("--daily");
if (
	daily &&
	(process.argv.includes("--demo") ||
		(!date && process.argv.includes("--compare")))
)
	throw Error("Nur eine Ausgabe wählen.");
const v91 = process.argv.includes("--v9.1");
if (v91 && (!date || !process.argv.includes("--compare")))
	throw Error("V9.1 benötigt --daily=JJJJ-MM-TT und --compare.");
const root = date
	? `.review/issues/${date}${v91 ? "/v9" : ""}`
	: daily
		? ".review/daily"
		: ".review";
if (daily && !existsSync(`${root}/editions`)) throw Error("Entwurf fehlt.");
const demo =
	!daily &&
	(process.argv.includes("--demo") || !existsSync(".review/editions"));
const [edition] = loadContent(demo ? "tests/fixtures/demo" : root, {
	preview: !demo,
});
if (
	!edition ||
	(date && edition.date !== date) ||
	(daily && edition.publishedAt)
)
	throw Error("Entwurf fehlt.");
const compare = process.argv.includes("--compare");
if (compare && demo) throw Error("Lokale Probeausgabe fehlt.");
const revisedRoot = v91
	? `.review/issues/${date}/v9.1`
	: date
		? `${root}/v9`
		: ".review/v2";
const revised = compare
	? loadContent(revisedRoot, { preview: true })[0]
	: undefined;
if (
	compare &&
	(!revised || revised.date !== edition.date || revised.publishedAt)
)
	throw Error("Überarbeitung fehlt oder gehört zu einer anderen Ausgabe.");
const workspace = revised
	? desk(
			`${revisedRoot}/desk`,
			revised.articles,
			desk(`${root}/desk`, edition.articles).list(),
			loadSources(revisedRoot),
		)
	: desk(
			`${root}/desk`,
			edition.articles,
			undefined,
			demo ? undefined : loadSources(root),
		);
const source = process.argv.includes("--eurostat")
	? await research().catch(() => {
			console.warn("Eurostat konnte nicht geprüft werden.");
			return null;
		})
	: null;
const releases = process.argv.includes("--destatis")
	? await headlines().catch(() => {
			console.warn("Destatis konnte nicht geprüft werden.");
			return null;
		})
	: null;
const port = v91
	? 4355
	: date && compare
		? 4353
		: date
			? 4351
			: daily
				? 4344
				: compare
					? 4343
					: 4341;
server(workspace, source, demo, releases).listen(port, "127.0.0.1", () =>
	console.log(`http://127.0.0.1:${port}/`),
);
