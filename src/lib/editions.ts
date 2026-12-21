import { getCollection } from "astro:content";
import { type Edition, loadContent } from "./content";
import { reviewRoot } from "./review";
export async function editions(): Promise<Edition[]> {
	const root = reviewRoot(process.env);
	if (root) return loadContent(root, { preview: true });
	const entries = await getCollection("editions");
	return entries
		.map((item) => item.data as Edition)
		.sort((a, b) => b.date.localeCompare(a.date));
}
