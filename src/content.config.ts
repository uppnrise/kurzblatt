import { existsSync } from "node:fs";
import { defineCollection } from "astro:content";
import { loadContent } from "./lib/content.ts";
const preview = process.env.KURZBLATT_REVIEW === "1";
if (preview && (process.env.KURZBLATT_RELEASE === "1" || process.env.CI))
	throw Error("Entwürfe sind nur lokal verfügbar.");
export const collections = {
	editions: defineCollection({
		loader: async () =>
			loadContent(
				preview
					? ".review"
					: process.env.KURZBLATT_DEMO !== "1" && existsSync("content/editions")
						? "content"
						: "tests/fixtures/demo",
				{ preview },
			).map((edition) => ({ id: edition.date, ...edition })),
	}),
};
