import { expect, test } from "vitest";
import { headlines } from "../scripts/news/destatis.ts";

const now = new Date("2026-12-21T11:00:00Z");
const url =
	"https://www.destatis.de/DE/Presse/Pressemitteilungen/2026/12/PD26_123_456.html";
const item = (link = url, day = 21) =>
	`<item><title>Test &amp; Beispiel</title><link>${link}</link><pubDate>Mon, ${day} Dec 2026 08:00:00 +0100</pubDate><description>Privat</description></item>`;
const feed = (items: string) =>
	`<rss version="2.0"><channel><title>Statistisches Bundesamt</title>${items}</channel></rss>`;
test("accept the official RSS envelope even when served as HTML, exclude expired, duplicate, foreign and future releases", async () => {
	const rows = await headlines(now, async (input, init) => {
		expect(String(input)).toMatch(/^https:\/\/www.destatis.de\/SiteGlobals\//);
		expect(init?.redirect).toBe("error");
		return new Response(
			feed(
				item() +
					item() +
					item(url.replace("123", "124"), 20) +
					item(url.replace("123", "125"), 22) +
					item(`${url}?a=1`) +
					item(url.replace(".de/", ".de.example.org/")),
			),
			{ headers: { "content-type": "text/html" } },
		);
	});
	expect(rows).toEqual([
		{ title: "Test & Beispiel", url, publishedAt: "2026-12-21T07:00:00.000Z" },
	]);
});
test("reject non-feed documents, DTD, oversized or partial data", async () => {
	for (const data of [
		"<html/>",
		feed(item()).slice(0, -7),
		`<!DOCTYPE rss>${feed(item())}`,
		feed("x".repeat(262145)),
	]) {
		await expect(
			headlines(now, async () => new Response(data)),
		).rejects.toThrow();
	}
});
