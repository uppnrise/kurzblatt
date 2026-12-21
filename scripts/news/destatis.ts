import { boundedText, fresh } from "./model.ts";
import { readChannel } from "./rss.js";

const endpoint =
	"https://www.destatis.de/SiteGlobals/Functions/RSSFeed/DE/RSSNewsfeed/Aktuell.xml";
const release =
	/^https:\/\/www\.destatis\.de\/DE\/Presse\/Pressemitteilungen\/\d{4}\/\d{2}\/PD\d{2}_[A-Z0-9_]+\.html$/;
export async function headlines(now = new Date(), send: typeof fetch = fetch) {
	const response = await send(endpoint, {
		redirect: "error",
		signal: AbortSignal.timeout(10000),
	});
	const items = readChannel(await boundedText(response, 262144));
	const found = new Map<
		string,
		{ title: string; url: string; publishedAt: string }
	>();
	for (const item of items) {
		const url = item.link.trim(),
			title = item.title.replace(/\s+/gu, " ").trim();
		const date = item.pubDate.trim();
		if (
			!release.test(url) ||
			!title ||
			title.length > 300 ||
			/[<>]/u.test(title) ||
			!/^\w{3}, \d{1,2} \w{3} \d{4} \d\d:\d\d:\d\d [+-]\d{4}$/.test(date) ||
			!fresh(date, now.toISOString())
		)
			continue;
		found.set(url, { title, url, publishedAt: new Date(date).toISOString() });
	}
	return [...found.values()].sort((a, b) =>
		b.publishedAt.localeCompare(a.publishedAt),
	);
}
