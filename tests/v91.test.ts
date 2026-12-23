import {
	cpSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { desk } from "../scripts/desk/store.ts";
import { styleChecks } from "../scripts/news/quality.ts";
import { allowed, manualReuse } from "../scripts/news/rules.ts";
import { loadContent, loadSources } from "../src/lib/content.ts";
import { reviewRoot } from "../src/lib/review.ts";

const fixture = "tests/fixtures/demo";
const a = loadContent(fixture)[0].articles[0];
test("A2 flags uncovered technical words, including inflected phrases", () => {
	const text = "Der amtstierärztliche Dienst kommt.";
	expect(
		styleChecks(text, { ...a, level: "A2" }, []).teaching.join(),
	).toContain("amtstierärztliche");
	expect(
		styleChecks(text, { ...a, level: "A2" }, [
			{ surface: "amtstierärztliche Dienst" },
		]).teaching,
	).toEqual([]);
	expect(styleChecks(text, { ...a, level: "B1" }, []).teaching).toEqual([]);
});
test("visible contact survives reimport without changing article or count", () => {
	const root = mkdtempSync(join(tmpdir(), "kb91-"));
	try {
		cpSync(fixture, root, { recursive: true });
		const contact = {
			recipient: "Amt",
			email: "info@example.org",
			notice: "Nur Hinweise.",
		};
		const story = {
			...a,
			facts: a.facts.map((f, i) => (i ? f : { ...f, contact })),
		};
		const db = desk(join(root, "desk"), [story]);
		const saved = db.save({
			id: a.id,
			status: "checked",
			version: db.list()[0].version,
			text: a.text,
			note: "privat",
		});
		const md = db.markdown(a.id, saved.version);
		expect(md.split("## Kontakt")[1]).toContain("info@example.org");
		const path = join(root, "news/2026/12", a.id + ".md");
		writeFileSync(path, md);
		const next = loadContent(root)[0].articles[0];
		expect(next.text).toBe(a.text);
		expect(next.wordCount).toBe(a.wordCount);
		writeFileSync(
			path,
			md.replace("## Kontakt", "## Kontakt\n\nAndere Stelle"),
		);
		expect(() => loadContent(root)).toThrow();
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
test("vocabulary references are separate HTTPS metadata", () => {
	const root = mkdtempSync(join(tmpdir(), "kb91-"));
	try {
		cpSync(fixture, root, { recursive: true });
		const id = a.terms[0].senseId,
			path = join(root, "vocabulary", id[0], id + ".md");
		const body = readFileSync(path, "utf8").replace(
			"schemaVersion: 1",
			"schemaVersion: 1\nreference: {publisher: Amt, url: 'https://example.org/word'}",
		);
		writeFileSync(path, body);
		expect(loadContent(root)[0].articles[0].terms[0].reference?.publisher).toBe(
			"Amt",
		);
		writeFileSync(path, body.replace("https:", "http:"));
		expect(() => loadContent(root)).toThrow();
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});
test("manual rights apply only to reviewed URL, credit and changes and never enable generation", () => {
	const s = loadSources(fixture).get("musterblatt")!;
	const link = { ...a.sources[0], attribution: s.publisher };
	const source = {
		...s,
		state: "candidate" as const,
		checkedAt: "2026-12-22",
		reviewBy: "2027-01-21",
		manualReuse: {
			url: link.url,
			credit: link.attribution,
			changes: link.changes,
		},
		permissions: { ...s.permissions, aiProcessing: false },
	};
	const day = "2026-12-23";
	expect(manualReuse(source, link, day)).toBe(true);
	for (const patch of [
		{ url: link.url + "2" },
		{ attribution: "falsch" },
		{ changes: "" },
		{ licenseUrl: "https://other.invalid" },
	])
		expect(manualReuse(source, { ...link, ...patch }, day)).toBe(false);
	expect(manualReuse(source, link, "2027-01-22")).toBe(false);
	expect(manualReuse({ ...source, state: "suspended" }, link, day)).toBe(false);
	expect(allowed(source, link.url, [link.url], day)).toBe(false);
});
test("private revision has its own reader and rejects ambiguous flags", () => {
	const env = { KURZBLATT_REVIEW: "1", KURZBLATT_V91: "2026-12-22" };
	expect(reviewRoot(env)).toBe(".review/issues/2026-12-22/v9.1");
	expect(() => reviewRoot({ ...env, KURZBLATT_V9: "2026-12-22" })).toThrow();
	expect(() => reviewRoot({ ...env, CI: "true" })).toThrow();
});
