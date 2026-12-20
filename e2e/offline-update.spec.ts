import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { expect, test } from "@playwright/test";

test("rejects a corrupt update and switches after the last open window closes", async ({
	page,
	context,
}) => {
	const worker = readFileSync("public/offline-cache.js", "utf8");
	const scope = "/kurzblatt/";
	let revision = "Erste Ausgabe";
	let corrupt = false;
	const server = createServer((request, response) => {
		if (request.url === `${scope}sw.js`) {
			const integrity = `sha256-${createHash("sha256").update(revision).digest("base64")}`;
			const inventory = {
				date: "2026-12-20",
				version: revision,
				files: { [scope]: integrity },
			};
			response.setHeader("content-type", "text/javascript");
			response.end(`${worker}\nstart(${JSON.stringify(inventory)});`);
		} else {
			response.setHeader("content-type", "text/html");
			response.end(corrupt ? "Fehler" : revision);
		}
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	try {
		const home = `http://127.0.0.1:${(server.address() as AddressInfo).port}${scope}`;
		await page.goto(home);
		await page.evaluate(async () => {
			await caches.open("other-site");
			await navigator.serviceWorker.register("./sw.js", { type: "module" });
			await navigator.serviceWorker.ready;
		});
		const other = await context.newPage();
		await other.goto(home);
		const update = () =>
			page.evaluate(async () => {
				const registration = await navigator.serviceWorker.ready;
				await registration.update();
				const worker = registration.installing;
				if (!worker) return registration.waiting ? "installed" : "redundant";
				return new Promise<string>((resolve) => {
					function check() {
						if (worker && ["installed", "redundant"].includes(worker.state))
							resolve(worker.state);
					}
					worker.addEventListener("statechange", check);
					check();
				});
			});
		revision = "Korrektur";
		corrupt = true;
		expect(await update()).toBe("redundant");
		const keys = () => page.evaluate(() => caches.keys());
		expect(await keys()).toEqual([
			"other-site",
			"kurzblatt:edition:Erste Ausgabe",
		]);
		corrupt = false;
		expect(await update()).toBe("installed");
		// Cut the origin itself. A worker can still reach loopback during browser emulation.
		server.close();
		server.closeAllConnections();
		await context.setOffline(true);
		await other.reload();
		await expect(other.locator("body")).toHaveText("Erste Ausgabe");
		await other.close();
		await page.close();
		const restart = await context.newPage();
		await restart.goto(home);
		await expect(restart.locator("body")).toHaveText("Korrektur");
		await expect
			.poll(() => restart.evaluate(() => caches.keys()))
			.toEqual(["other-site", "kurzblatt:edition:Korrektur"]);
	} finally {
		server.close();
	}
});
