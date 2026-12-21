import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { headlines } from "../news/destatis.ts";
import type { packet } from "../news/eurostat.ts";
import type { desk } from "./store.ts";

const assets = new Map([
	["/favicon.ico", ["image/svg+xml", "public/icon.svg"]],
	["/", ["text/html; charset=utf-8", "scripts/desk/index.html"]],
	["/desk.css", ["text/css", "scripts/desk/desk.css"]],
	["/desk.js", ["text/javascript", "scripts/desk/desk.js"]],
	[
		"/sans",
		[
			"font/woff2",
			"node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2",
		],
	],
	[
		"/serif",
		[
			"font/woff2",
			"node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-wght-normal.woff2",
		],
	],
]);
export function server(
	db: ReturnType<typeof desk>,
	source: ReturnType<typeof packet> | null,
	demo = true,
	releases: Awaited<ReturnType<typeof headlines>> | null = null,
) {
	return createServer(async (req, res) => {
		const host = `127.0.0.1:${req.socket.localPort}`;
		res.setHeader("Cache-Control", "no-store");
		res.setHeader(
			"Content-Security-Policy",
			"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
		);
		res.setHeader("Referrer-Policy", "no-referrer");
		res.setHeader("X-Content-Type-Options", "nosniff");
		res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
		function send(code: number, data: unknown) {
			res.writeHead(code, { "Content-Type": "application/json" });
			res.end(JSON.stringify(data));
		}
		if (
			req.headers.host !== host ||
			(req.headers.origin && req.headers.origin !== `http://${host}`)
		)
			return send(403, null);
		try {
			if (req.method === "GET") {
				const match = /^\/export\/([a-z0-9-]+)\/([a-f0-9]{64})$/.exec(
					req.url || "",
				);
				if (match) {
					const md = db.markdown(match[1], match[2]);
					res.writeHead(200, {
						"Content-Type": "text/markdown; charset=utf-8",
						"Content-Disposition": `attachment; filename="${match[1]}.md"`,
					});
					res.end(md);
					return;
				}
				const asset = assets.get(req.url || "");
				if (asset) {
					const bytes = readFileSync(asset[1]);
					res.writeHead(200, { "Content-Type": asset[0] });
					res.end(bytes);
					return;
				}
				if (req.url === "/data")
					return send(200, { articles: db.list(), source, demo, releases });
			}
			if (req.method === "POST" && req.url === "/save") {
				if (
					!req.headers.origin ||
					req.headers["content-type"] !== "application/json"
				)
					return send(403, null);
				const chunks: Buffer[] = [];
				let size = 0;
				for await (const part of req) {
					size += part.length;
					if (size > 32768) return send(413, null);
					chunks.push(part);
				}
				return send(200, db.save(JSON.parse(Buffer.concat(chunks).toString())));
			}
			send(404, null);
		} catch {
			send(409, null);
		}
	});
}
