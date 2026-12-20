import { getCollection } from "astro:content";
import type { Edition } from "./content";
export async function editions(): Promise<Edition[]> {
	const entries = await getCollection("editions");
	return entries
		.map((item) => item.data as Edition)
		.sort((a, b) => b.date.localeCompare(a.date));
}
