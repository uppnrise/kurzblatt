import { articleSchema, type Source } from "../../src/lib/content.ts";
import { boundedJson } from "./model.ts";
import { allowed } from "./rules.ts";

export interface Feed {
	sourceId: string;
	url: string;
	articlePath: string;
}

export async function readFeed(
	feed: Feed,
	source: Source,
	today: string,
	send: typeof fetch = fetch,
) {
	if (
		feed.sourceId !== source.sourceId ||
		!allowed(source, feed.url, [feed.url], today) ||
		!/^\/(?:[a-zA-Z0-9_-]+\/)+$/.test(feed.articlePath)
	)
		return [];
	try {
		const response = await send(feed.url, {
			redirect: "error",
			signal: AbortSignal.timeout(10000),
			headers: { Accept: "application/json" },
		});
		const data: unknown = await boundedJson(response, 262144);
		if (!Array.isArray(data) || data.length > 30) return [];
		return data.flatMap((item) => {
			const parsed = articleSchema.safeParse(item);
			if (!parsed.success) return [];
			const article = parsed.data;
			const valid = article.sources.every((s) => {
				const u = new URL(s.url);
				return (
					s.sourceId === source.sourceId &&
					u.origin === new URL(feed.url).origin &&
					u.pathname.startsWith(feed.articlePath) &&
					/^[a-zA-Z0-9_/-]+$/.test(u.pathname) &&
					!u.search &&
					allowed(source, s.url, [u.href], today) &&
					source.allowedHosts.includes(new URL(s.licenseUrl).hostname)
				);
			});
			if (!valid || article.facts.some((f) => f.sourceId !== feed.sourceId))
				return [];
			return [article];
		});
	} catch {
		return [];
	}
}
