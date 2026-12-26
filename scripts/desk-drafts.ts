import { fileURLToPath } from "node:url";
import { server } from "./desk/server.ts";
import { desk } from "./desk/store.ts";
import { insideReview, loadDrafts } from "./news/drafts.ts";

// pnpm desk:drafts <folder under .review/>
// The desk for generator drafts of `pnpm draft`. The notice is the evidence,
// edits and notes are saved next to the drafts. Nothing here is an edition.
if (process.env.KURZBLATT_RELEASE === "1" || process.env.CI)
	throw Error("Nur lokal");
const root = fileURLToPath(new URL("../", import.meta.url));
const folder = insideReview(
	root,
	process.argv[2]?.replace(/^--drafts=/u, "") ?? "",
);
const workspace = desk(`${folder}/desk`, loadDrafts(folder));
server(workspace, null, false).listen(4346, "127.0.0.1", () =>
	console.log("http://127.0.0.1:4346/"),
);
