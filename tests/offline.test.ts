import { expect, test } from "vitest";
import { handles } from "../public/offline-cache.js";
import { editionPages, packageVersion } from "../scripts/offline.mjs";

const day = "/kurzblatt/2026/12/20/";
const pages = [
	day,
	"/kurzblatt/woerter/",
	...["a", "b", "c", "d", "e"].map((slug) => `${day + slug}/`),
];
function fixture(paths: string[]) {
	return (
		'<main data-edition="2026-12-20">' +
		paths.map((path) => `<a data-offline-page="${path}"></a>`).join("") +
		'<a href="/kurzblatt/2026/11/30/"></a></main>'
	);
}
test("includes only the complete latest edition and saved words", () => {
	expect(editionPages(fixture(pages))?.pages).toEqual([
		"/kurzblatt/",
		...pages,
	]);
	expect(() => editionPages(fixture(pages.slice(1)))).toThrow();
	expect(() => editionPages(fixture([...pages, "/other/"]))).toThrow();
	expect(() =>
		editionPages(fixture([...pages.slice(0, -1), "/kurzblatt/2025/12/20/e/"])),
	).toThrow();
});
test("same-day dependency changes invalidate the package", () => {
	expect(packageVersion("2026-12-20", { "a.css": "one" })).not.toBe(
		packageVersion("2026-12-20", { "a.css": "two" }),
	);
});
test("ignores writes and requests outside the project", () => {
	const scope = "https://bnacar.dev/kurzblatt/";
	expect(handles(new Request(`${scope}article/?level=B1`), scope)).toBe(true);
	for (const url of [
		"https://bnacar.dev/",
		"https://other.example/kurzblatt/",
		`${scope}../a`,
		`${scope}../kurzblatt-other/`,
	]) {
		expect(handles(new Request(url), scope)).toBe(false);
	}
	expect(handles(new Request(scope, { method: "POST" }), scope)).toBe(false);
});
test("explicit empty edition state builds without a package", () => {
	expect(editionPages("<main data-empty-edition></main>")).toBeNull();
	expect(() => editionPages("<main></main>")).toThrow();
});
