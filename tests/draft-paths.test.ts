import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import {
	insideReview,
	pendingNotices,
	saveDraft,
} from "../scripts/news/drafts.ts";
import type { StagedResult } from "../scripts/news/staged.ts";

const root = mkdtempSync(join(tmpdir(), "root-"));
test("a folder inside .review resolves against the project root", () => {
	expect(insideReview(root, ".review/drafts/x")).toBe(
		join(root, ".review/drafts/x"),
	);
	expect(insideReview(root, join(root, ".review/drafts/x"))).toBe(
		join(root, ".review/drafts/x"),
	);
});
test("anything that leaves .review is refused", () => {
	for (const bad of [
		".review/../src",
		"src",
		".review",
		"/etc",
		join(root, "src"),
		".review/drafts/../../src",
		"",
	])
		expect(() => insideReview(root, bad)).toThrow(".review");
});
const result = {
	level: "A2",
	title: "t",
	text: "x",
	terms: [],
	facts: [],
	claims: null,
	claimIssues: [],
	status: "ok",
	open: [],
} as StagedResult;
const notices = [
	{ id: "n1", level: "A2" as const, heading: "A2 Eins", notice: "Beleg eins." },
	{ id: "n2", level: "A2" as const, heading: "A2 Zwei", notice: "Beleg zwei." },
];
test("finished notices are skipped and open ones are returned", () => {
	const d = join(root, ".review/p1");
	mkdirSync(d, { recursive: true });
	saveDraft(d, { ...notices[0], date: "2026-12-26", result });
	expect(pendingNotices(notices, d).map((n) => n.id)).toEqual(["n2"]);
});
test("an absolute path next to the project is refused, an empty one too", () => {
	const other = mkdtempSync(join(tmpdir(), "other-"));
	expect(() => insideReview(root, join(other, ".review/x"))).toThrow(".review");
	expect(() => insideReview(root, "")).toThrow(".review");
});
test("the same text under another heading is another notice", () => {
	const d = join(root, ".review/p3");
	mkdirSync(d, { recursive: true });
	saveDraft(d, { ...notices[0], heading: "A2 Anders", date: "x", result });
	expect(() => pendingNotices(notices, d)).toThrow("n1");
});
test("a stored draft of another notice under the same id is refused", () => {
	const d = join(root, ".review/p2");
	mkdirSync(d, { recursive: true });
	saveDraft(d, {
		...notices[0],
		notice: "Ein anderer Beleg.",
		date: "x",
		result,
	});
	expect(() => pendingNotices(notices, d)).toThrow("n1");
	writeFileSync(join(d, "n1.json"), "{ kaputt");
	expect(() => pendingNotices(notices, d)).toThrow("n1");
});
test("a folder that does not exist yet has everything to do", () => {
	expect(pendingNotices(notices, join(root, ".review/new"))).toHaveLength(2);
});
