import { expect, test } from "@playwright/test";

test("restart offline, switch levels, and recover from an uncached link", async ({
	page,
	context,
}) => {
	await page.goto("./");
	await expect(page.locator("[data-offline]")).toContainText(
		"Offline verfügbar",
	);
	const paths = await page
		.locator("[data-offline-page]")
		.evaluateAll((nodes) => [
			...new Set(
				nodes.map((node) => node.getAttribute("data-offline-page") as string),
			),
		]);
	expect(paths).toHaveLength(7);
	await page.close();
	await context.setOffline(true);
	const restarted = await context.newPage();
	await restarted.goto("./");
	await expect(restarted.locator("[data-offline]")).toContainText(
		"Offline · Ausgabe vom",
	);
	for (const path of paths) {
		await restarted.goto(`${path}?stufe=B1`);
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
	await restarted.goto("./2025/12/31/unbekannt/");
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
