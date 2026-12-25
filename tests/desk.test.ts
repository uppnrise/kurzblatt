import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { desk } from "../scripts/desk/store.ts";
import { packet } from "../scripts/news/eurostat.ts";
import { loadContent } from "../src/lib/content.ts";

const codes = {
	freq: "M",
	s_adj: "SA",
	age: "TOTAL",
	unit: "PC_ACT",
	sex: "T",
	geo: "DE",
};
const data = {
	version: "2.0",
	class: "dataset",
	source: "ESTAT",
	extension: { id: "UNE_RT_M" },
	updated: "2026-03-01T10:00:00+0100",
	id: [...Object.keys(codes), "time"],
	size: [1, 1, 1, 1, 1, 1, 3],
	dimension: {
		...Object.fromEntries(
			Object.entries(codes).map(([k, v]) => [
				k,
				{ category: { index: { [v]: 0 } } },
			]),
		),
		time: { category: { index: { "2026-02": 2, "2025-12": 0, "2026-01": 1 } } },
	},
	value: { "0": 4.3, "1": 4.1 },
};
const now = new Date("2026-03-02");
test("German Eurostat series skips unavailable trailing period and preserves reference and provenance", () => {
	const p = packet(data, now);
	expect(p.period).toBe("2026-01");
	expect(p.facts[0].statement).toContain("4,1 Prozent");
	expect(p.facts[1].statement).toContain("Dezember 2025");
	expect(p.attribution).toContain("10.2908/UNE_RT_M");
	expect(p.publishedAt).toBeNull();
});
test("reject wrong unit, unknown flag, missing prior month, impossible or stale numbers", () => {
	for (const patch of [
		{ source: "OTHER" },
		{
			dimension: {
				...data.dimension,
				unit: { category: { index: { THS_PER: 0 } } },
			},
		},
		{ status: { 1: "p" } },
		{ value: { 0: 1, 2: 3 } },
		{ value: { 0: 1, 1: 101 } },
		{ value: { 0: 1, 1: null } },
		{ updated: "2027-01-01" },
	])
		expect(() => packet({ ...data, ...patch }, now)).toThrow();
	expect(() => packet(data, new Date("2027-03-01"))).toThrow();
});
const a = loadContent("tests/fixtures/demo")[0].articles[0];
test("desk holds invalid text, supports redrafting, rejects stale saves and resets decisions on changed evidence", () => {
	const path = mkdtempSync(join(tmpdir(), "review-"));
	try {
		const db = desk(path, [a]);
		const initial = db.list()[0];
		const change = {
			id: a.id,
			version: initial.version,
			text: "Kurz.",
			note: "Prüfen",
			status: "checked",
		};
		expect(() => db.save(change)).toThrow();
		const draft = db.save({ ...change, status: "open" });
		expect(draft.warnings.length).toBeGreaterThan(0);
		expect(() => db.save({ ...change, status: "open" })).toThrow();
		const saved = db.save({ ...change, version: draft.version, text: a.text });
		expect(desk(path, [a]).list()[0].status).toBe("checked");
		expect(saved.note).toBe("Prüfen");
		const markdown = db.markdown(a.id, saved.version);
		expect(markdown).toContain(`## ${a.level}`);
		expect(markdown).not.toContain("Prüfen");
		expect(markdown).not.toContain("wordCount");
		expect(() => db.markdown(a.id, draft.version)).toThrow();
		expect(desk(path, [{ ...a, title: "Neu" }]).list()[0].status).toBe("open");
		expect(() => db.save({ ...change, id: "../bad" })).toThrow();
	} finally {
		rmSync(path, { recursive: true, force: true });
	}
});

import { server } from "../scripts/desk/server.ts";

test("loopback editor blocks cross-site saves and private file reads", async () => {
	const path = mkdtempSync(join(tmpdir(), "local-"));
	const app = server(desk(path, [a]), null, true, []);
	try {
		await new Promise<void>((resolve) => app.listen(0, "127.0.0.1", resolve));
		const addr = app.address();
		if (!addr || typeof addr === "string") throw Error();
		const url = `http://127.0.0.1:${addr.port}`;
		expect((await fetch(`${url}/.env.local`)).status).toBe(404);
		const payload = await (await fetch(`${url}/data`)).json();
		expect(payload.releases).toEqual([]);
		const [item] = payload.articles;
		const send = (origin: string) =>
			fetch(`${url}/save`, {
				method: "POST",
				headers: { origin, "Content-Type": "application/json" },
				body: JSON.stringify({
					id: item.id,
					version: item.version,
					text: item.text,
					note: "ok",
					status: "checked",
				}),
			});
		expect((await send("https://example.org")).status).toBe(403);
		const response = await send(url);
		expect(response.status).toBe(200);
		const saved = await response.json();
		const file = await fetch(`${url}/export/${item.id}/${saved.version}`);
		expect(file.headers.get("content-disposition")).toContain(`${item.id}.md`);
		expect(await file.text()).toContain(item.text);
		expect((await send(url)).status).toBe(409);
	} finally {
		app.close();
		rmSync(path, { recursive: true, force: true });
	}
});
test("comparison isolates prior notes and approval from an independently editable revision", () => {
	const path = mkdtempSync(join(tmpdir(), "comparison-"));
	try {
		const original = desk(join(path, "old"), [a]);
		const before = original.save({
			id: a.id,
			version: original.list()[0].version,
			text: a.text,
			note: "privat",
			status: "checked",
		});
		const revised = desk(join(path, "new"), [a], original.list());
		const item = revised.list()[0];
		expect(item.previous?.note).toBe("privat");
		expect(item.previous?.text).toBe(before.text);
		expect(item.note).toBe("");
		expect(item.status).toBe("open");
		expect(item.quality.automatic).not.toBe("blocked");
		expect(item.rightsApproved).toBe(false);
		const updated = revised.save({
			id: item.id,
			version: item.version,
			text: item.text,
			note: "neu",
			status: "checked",
		});
		expect(updated.previous?.note).toBe("privat");
		expect(revised.markdown(item.id, updated.version)).not.toContain("privat");
		expect(original.list()[0]).toEqual(before);
		expect(() => desk(path, [a], [])).toThrow();
		expect(() => desk(path, [a], [{ ...before, level: "B2" }])).toThrow();
	} finally {
		rmSync(path, { recursive: true, force: true });
	}
});

import { dailyDate } from "../scripts/desk/options.ts";

test("dated desks isolate editions and reject invalid or ambiguous paths", () => {
	expect(dailyDate(["--daily=2026-12-22", "--destatis"])).toBe("2026-12-22");
	expect(dailyDate(["--daily"])).toBeUndefined();
	for (const args of [
		["--daily=../x"],
		["--daily=2026-02-29"],
		["--daily", "--daily=2026-12-22"],
	])
		expect(() => dailyDate(args)).toThrow();
});
test("an unreadable or incomplete word list cannot be marked checked", () => {
	const path = mkdtempSync(join(tmpdir(), "review-"));
	try {
		for (const terms of [[], a.terms.slice(0, 4)]) {
			const db = desk(path, [{ ...a, terms }]);
			const initial = db.list()[0];
			expect(initial.sourceBlockers.join()).toContain("Lernwörter");
			expect(() =>
				db.save({
					id: a.id,
					version: initial.version,
					text: a.text,
					note: "",
					status: "checked",
				}),
			).toThrow(/Bitte zuerst alle Hinweise prüfen/);
		}
	} finally {
		rmSync(path, { recursive: true, force: true });
	}
});
