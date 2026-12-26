import { readFileSync } from "node:fs";
import { relative } from "node:path";
import { fileURLToPath } from "node:url";
import { loadContent } from "../src/lib/content.ts";
import { desk } from "./desk/store.ts";
import { insideReview, loadDrafts } from "./news/drafts.ts";
import { parsePlan, promoteArticle, writeFiles } from "./news/promote.ts";

// pnpm promote <drafts folder> <draft id, e.g. n1> --plan=<plan.json> [--root=<tree>]
// Turns one draft that the desk has marked "Geprüft" into an article, its
// dictionary entries and an edition file under .review/issues/<date>/, then
// loads the tree with the real loader in preview mode. The plan holds what a
// generator cannot know: source facts, part of speech and forms of each word.
// Nothing is published and the source record must already exist as
// sources/<sourceId>.md in the tree. This tool never marks a draft as checked.
if (process.env.KURZBLATT_RELEASE === "1" || process.env.CI)
	throw Error("Nur lokal");
const root = fileURLToPath(new URL("../", import.meta.url));
const [, , folderArg, id, ...flags] = process.argv;
const flag = (name: string) =>
	flags.find((f) => f.startsWith(`--${name}=`))?.slice(name.length + 3);
const planFile = flag("plan");
if (!folderArg || !id || !planFile)
	throw Error("promote <Ordner> <n1> --plan=<plan.json> [--root=<Baum>]");
const folder = insideReview(root, folderArg);
const plan = parsePlan(JSON.parse(readFileSync(planFile, "utf8")));
const target = insideReview(
	root,
	flag("root") ?? `.review/issues/${plan.date}`,
);

const item = desk(`${folder}/desk`, loadDrafts(folder))
	.list()
	.find((a) => a.id === `g-${id}`);
if (!item) throw Error(`Entwurf ${id} nicht gefunden.`);
if (item.status !== "checked")
	throw Error(
		`${id} ist nicht als „Geprüft“ markiert. Das entscheidet die Redaktion in der Redaktionsansicht.`,
	);
const facts = item.facts[0];
const result = promoteArticle(
	target,
	{
		level: item.level,
		title: item.title,
		text: item.text,
		notice: facts.statement,
		heading: facts.locator.replace(/^Bekanntmachung · /u, ""),
		terms: item.terms.map(({ surface, definition, examples }) => ({
			surface,
			definition,
			examples,
		})),
	},
	plan,
);
if (result.issues.length) {
	console.error(result.issues.map((i) => `- ${i}`).join("\n"));
	throw Error("Nichts geschrieben: Plan oder Entwurf ergänzen.");
}
writeFiles(target, result.files);
for (const f of result.files) console.log("geschrieben:", f.path);
try {
	const editions = loadContent(target, { preview: true });
	console.log(
		`Vorschau lädt: ${editions.length} Ausgabe(n), ${editions.flatMap((e) => e.articles).length} Artikel. Ansehen mit KURZBLATT_REVIEW=1, Baum ${relative(root, target)}.`,
	);
} catch (error) {
	console.error(error instanceof Error ? error.message : error);
	throw Error("Der Baum lässt sich nicht laden. Dateien prüfen und anpassen.");
}
