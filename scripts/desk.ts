import { existsSync } from "node:fs";
import { loadContent } from "../src/lib/content.ts";
import { server } from "./desk/server.ts";
import { desk } from "./desk/store.ts";
import { research } from "./news/eurostat.ts";

if (process.env.KURZBLATT_RELEASE === "1" || process.env.CI)
	throw Error("Nur lokal");
const demo = process.argv.includes("--demo") || !existsSync(".review/editions");
const [edition] = loadContent(demo ? "tests/fixtures/demo" : ".review", {
	preview: !demo,
});
const source = process.argv.includes("--eurostat")
	? await research().catch(() => {
			console.warn("Eurostat konnte nicht geprüft werden.");
			return null;
		})
	: null;
server(desk(".review/desk", edition.articles), source, demo).listen(
	4341,
	"127.0.0.1",
	() => console.log("http://127.0.0.1:4341/"),
);
