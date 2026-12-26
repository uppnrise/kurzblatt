import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { loadDrafts, saveDraft } from "../scripts/news/drafts.ts";
import type { StagedResult } from "../scripts/news/staged.ts";

const result: StagedResult = {
	level: "B1",
	title: "Titel",
	text: "Text.",
	terms: [],
	facts: [],
	claims: null,
	claimIssues: [],
	status: "ok",
	open: [],
};
const entry = (id: string) => ({
	id,
	heading: `B1 ${id}`,
	notice: "Beleg.",
	date: "2026-12-26",
	result,
});
const dir = () => mkdtempSync(join(tmpdir(), "drafts-"));

test("a saved draft is read back as a desk article, in file order", () => {
	const d = dir();
	saveDraft(d, entry("n2"));
	saveDraft(d, entry("n10"));
	saveDraft(d, entry("n1"));
	const articles = loadDrafts(d);
	expect(articles.map((a) => a.id)).toEqual(["g-n1", "g-n2", "g-n10"]);
	expect(articles[0].facts[0].statement).toBe("Beleg.");
});
test("files that are not drafts are ignored and a broken draft is named", () => {
	const d = dir();
	saveDraft(d, entry("n1"));
	writeFileSync(join(d, "report.md"), "# Bericht");
	writeFileSync(join(d, "summary.json"), "{}");
	mkdirSync(join(d, "desk"));
	expect(loadDrafts(d)).toHaveLength(1);
	writeFileSync(join(d, "n3.json"), "{ kaputt");
	expect(() => loadDrafts(d)).toThrow("n3.json");
});
test("a folder without drafts is an error, not an empty desk", () => {
	expect(() => loadDrafts(dir())).toThrow("Entwürfe fehlen");
});
