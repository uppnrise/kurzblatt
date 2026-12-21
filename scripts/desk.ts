import { existsSync } from "node:fs";
import { loadContent } from "../src/lib/content.ts";
import { server } from "./desk/server.ts";
import { desk } from "./desk/store.ts";
import { headlines } from "./news/destatis.ts";
import { research } from "./news/eurostat.ts";

if (process.env.KURZBLATT_RELEASE === "1" || process.env.CI)
	throw Error("Nur lokal");
const demo = process.argv.includes("--demo") || !existsSync(".review/editions");
const [edition] = loadContent(demo ? "tests/fixtures/demo" : ".review", {
	preview: !demo,
});
const compare = process.argv.includes("--compare");
if (compare && demo) throw Error("Lokale Probeausgabe fehlt.");
const workspace = compare
	? desk(
			".review/v2/desk",
			loadContent(".review/v2", { preview: true })[0].articles,
			desk(".review/desk", edition.articles).list(),
		)
	: desk(".review/desk", edition.articles);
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
const port = compare ? 4343 : 4341;
server(workspace, source, demo, releases).listen(port, "127.0.0.1", () =>
	console.log(`http://127.0.0.1:${port}/`),
);
