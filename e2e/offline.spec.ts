import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test } from "@playwright/test";

test("restart offline, switch levels, and recover from an uncached link", async ({
	page,
	context,
	baseURL,
}) => {
	// Give this test a dedicated origin that we can actually shut down.
	const server = createServer(async (req, res) => {
		try {
			const url = new URL(req.url || "/", baseURL);
			if (url.origin !== new URL(baseURL!).origin) return res.destroy();
			const upstream = await fetch(url);
			res.writeHead(upstream.status, {
				"Content-Type":
					upstream.headers.get("content-type") || "application/octet-stream",
			});
			res.end(Buffer.from(await upstream.arrayBuffer()));
		} catch {
			res.destroy();
		}
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	const origin = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
	const home = origin + new URL(baseURL!).pathname;
	let paths: string[];
	try {
		await page.goto(home);
		await expect(page.locator("[data-offline]")).toContainText(
			"Offline verfügbar",
		);
		paths = await page
			.locator("[data-offline-page]")
			.evaluateAll((nodes) => [
				...new Set(
					nodes.map((node) => node.getAttribute("data-offline-page") as string),
				),
			]);
		expect(paths).toHaveLength(7);
		await page.close();
	} finally {
		server.close();
		server.closeAllConnections();
	}
	await context.setOffline(true);
	const restarted = await context.newPage();
	await restarted.goto(home);
	await expect(restarted.locator("[data-offline]")).toContainText(
		"Offline · Ausgabe vom",
	);
	for (const path of paths) {
		await restarted.goto(`${origin}${path}?stufe=B1`);
		await expect(restarted.locator("main")).toBeVisible();
		await expect(restarted.locator("main")).not.toContainText(
			"offline nicht verfügbar",
		);
		if (!/\/\d{4}\/\d{2}\/\d{2}\/[a-z0-9-]+\/$/.test(path)) continue;
		for (const level of ["B1", "B2", "A1", "A2"]) {
			if (level !== "B1")
				await restarted
					.getByRole("button", { name: level, exact: true })
					.click();
			await expect(restarted.locator("[data-version]:visible")).toHaveAttribute(
				"data-version",
				level,
			);
		}
	}
	await restarted.goto(home + "2025/12/31/unbekannt/");
	await expect(
		restarted.getByText("Diese Nachricht ist offline nicht verfügbar."),
	).toBeVisible();
	await restarted
		.getByRole("link", { name: "Zur gespeicherten Ausgabe" })
		.click();
	await expect(restarted.locator("[data-offline]")).toContainText(
		"Offline · Ausgabe vom",
	);
});
