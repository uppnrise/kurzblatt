import { defineCollection } from "astro:content";
import { existsSync } from "node:fs";
import { loadContent } from "./lib/content.ts";
import { reviewRoot } from "./lib/review.ts";

// Local desks share a project directory. Keep their private trees out of Astro's shared store.
const preview = reviewRoot(process.env);
export const collections = {
	editions: defineCollection({
		loader: async () =>
			preview
				? []
				: loadContent(
						process.env.KURZBLATT_DEMO !== "1" && existsSync("content/editions")
							? "content"
							: "tests/fixtures/demo",
					).map((edition) => ({ id: edition.date, ...edition })),
	}),
};
