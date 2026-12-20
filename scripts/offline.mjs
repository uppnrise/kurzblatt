import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const base = "/kurzblatt/";
export function editionPages(html) {
	const date = html.match(/data-edition="(\d{4}-\d{2}-\d{2})"/)?.[1];
	if (!date && html.includes("data-empty-edition")) return null;
	if (!date) throw new Error("Das Ausgabedatum fehlt.");
	const day = `${base + date.replaceAll("-", "/")}/`;
	const pages = [
		base,
		...new Set(
			Array.from(
				html.matchAll(/data-offline-page="([^"]+)"/g),
				(match) => match[1],
			),
		),
	];
	const stories = pages.filter(
		(page) =>
			page.startsWith(day) && /^[a-z0-9-]+\/$/.test(page.slice(day.length)),
	);
	if (
		!pages.includes(day) ||
		!pages.includes(`${base}woerter/`) ||
		!stories.length ||
		stories.length > 5 ||
		pages.length !== stories.length + 3
	) {
		throw new Error(
			`Ungültige Seiten für die Offline-Ausgabe: ${pages.join(", ")}`,
		);
	}
	return { date, pages };
}
export function packageVersion(date, files) {
	return createHash("sha256")
		.update(JSON.stringify([date, files]))
		.digest("hex");
}
if (import.meta.main) {
	const inventory = editionPages(readFileSync("dist/index.html", "utf8"));
	if (!inventory) process.exit(0);
	const { date, pages } = inventory;
	const day = `${date.replaceAll("-", "/")}/`;
	for (const entry of readdirSync(`dist/${day}`, { withFileTypes: true })) {
		if (entry.isDirectory() && !pages.includes(`${base + day + entry.name}/`))
			throw new Error(`Nachricht fehlt im Offline-Paket: ${entry.name}`);
	}
	const assets = readdirSync("dist", { recursive: true })
		.filter(
			(path) =>
				/\.(?:png|svg|ico|woff2?|webmanifest|css|m?js)$/.test(path) &&
				!["sw.js", "offline-cache.js"].includes(path),
		)
		.sort();
	const files = {};
	for (const path of [
		...pages,
		...assets.map((a) => base + a),
		`${base}offline.html`,
	]) {
		const content = readFileSync(
			"dist/" +
				path.slice(base.length) +
				(path.endsWith("/") ? "index.html" : ""),
		);
		files[path] =
			`sha256-${createHash("sha256").update(content).digest("base64")}`;
	}
	const edition = { date, version: packageVersion(date, files), files };
	writeFileSync("dist/offline.json", JSON.stringify(edition));
	// Embed the inventory so the browser's worker update and edition switch are atomic.
	writeFileSync(
		"dist/sw.js",
		readFileSync("public/offline-cache.js", "utf8") +
			"\nstart(" +
			JSON.stringify(edition) +
			");\n",
	);
}
