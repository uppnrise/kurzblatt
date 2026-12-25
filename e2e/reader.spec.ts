import { expect, test } from "@playwright/test";

test("read a fixed level, save a word and return to it", async ({ page }) => {
	await page.goto("./");
	await expect(page.locator("html")).toHaveAttribute("lang", "de");
	const heading = page.locator("h1");
	await expect(heading).toContainText("Ein Bus");
	await expect(page.locator(".story")).toHaveCount(1);
	await expect(page.locator(".story-level")).toHaveText("A2");
	await expect(page.getByRole("button", { name: /^(A2|B1|B2)$/ })).toHaveCount(
		0,
	);
	const term = page.locator(".term:visible").first();
	await term.click();
	const dialog = page.getByRole("dialog");
	const lemma = await dialog.locator("h2").innerText();
	await expect(dialog.locator("li")).toHaveCount(2);
	await dialog.getByText("Speichern", { exact: true }).click();
	await page.keyboard.press("Escape");
	await expect(term).toBeFocused();
	await page.getByRole("link", { name: "Wörter", exact: true }).click();
	await expect(page.locator("main")).toContainText(lemma);
	await page.getByRole("button", { name: "Entfernen", exact: true }).click();
	await page.getByText("Rückgängig").click();
	await page.reload();
	await expect(page.locator("main")).toContainText(lemma);
});
test("progress, archive, completion and settings on mobile", async ({
	page,
}) => {
	await page.setViewportSize({ width: 320, height: 680 });
	await page.goto("./");
	await page.getByRole("button", { name: "Einstellungen" }).click();
	await page.getByText("Dunkel", { exact: true }).click();
	await page.getByText("Groß", { exact: true }).click();
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
		320,
	);
	await page.keyboard.press("ArrowRight");
	await expect(page.getByText("2 von 5", { exact: true })).toBeVisible();
	const title = await page.locator("h1").innerText();
	await page.getByText("Archiv", { exact: true }).first().click();
	await page.getByLabel("Vorheriger Monat").click();
	await expect(page.locator("main")).toContainText("Dezember 2025");
	await page.getByText("Heute", { exact: true }).first().click();
	await expect(page.locator("h1")).toHaveText(title);
	for (let i = 0; i < 3; i++)
		await page.getByText("Weiter", { exact: true }).click();
	await page.getByText("Abschließen", { exact: true }).click();
	await expect(page.locator("main")).toContainText("Das war’s für heute.");
	await page.getByText("Noch einmal lesen").click();
	await expect(page.locator("h1")).toContainText("Ein Bus");
});
test("article works without JavaScript", async ({ browser, baseURL }) => {
	const page = await browser.newPage({ javaScriptEnabled: false, baseURL });
	await page.goto("./2026/12/20/ein-bus-fuer-den-markt/");
	await expect(page.locator("[data-version=A2]")).toBeVisible();
	await expect(page.getByText("Weiter", { exact: true })).toBeVisible();
	await page.close();
});
test("keeps all reading controls in view and serves local resources", async ({
	page,
	baseURL,
}, testInfo) => {
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("request", (req) => {
		if (!req.url().startsWith(baseURL!)) errors.push(req.url());
	});
	for (const width of [1280, 390, 320]) {
		await page.setViewportSize({ width, height: 900 });
		await page.goto("./");
		await page.evaluate(() => document.fonts.ready);
		for (const link of await page.locator(".progress a:visible").all()) {
			const target = await link.boundingBox();
			expect(target?.width).toBeGreaterThanOrEqual(24);
			expect(target?.height).toBeGreaterThanOrEqual(24);
		}
		expect(
			await page.evaluate(() => document.documentElement.scrollWidth),
		).toBe(width);
		await page.screenshot({
			path: testInfo.outputPath(width + ".png"),
			fullPage: true,
		});
		await page.locator(".term:visible").first().click();
		await page.screenshot({ path: testInfo.outputPath(width + "-word.png") });
		await page.keyboard.press("Escape");
	}
	expect(errors).toEqual([]);
});
test("an archive article never replaces today's progress or preferences", async ({
	page,
}) => {
	await page.goto("./");
	await page.getByText("Weiter", { exact: true }).click();

	const story = "Bänke am Fluss";
	const path = "/kurzblatt/2026/12/20/baenke-am-fluss/";
	const savedPath = () =>
		page.evaluate(
			() =>
				JSON.parse(localStorage.getItem("kurzblatt:v1:current") ?? "{}").last,
		);
	await expect(page.locator("h1")).toHaveText(story);
	// A visible server-rendered heading can precede the module that records progress.
	await expect.poll(savedPath).toBe(path);
	await page.goto("./2025/12/31/musik-im-park/?stufe=B2");
	await expect(page.locator("[data-version]:visible")).toHaveAttribute(
		"data-version",
		"B1",
	);
	await page.getByText("Abschließen", { exact: true }).click();
	await expect(page.locator("#done")).toBeVisible();
	expect(await savedPath()).toBe(path);
	await page.getByText("Heute", { exact: true }).click();
	await expect(page.locator("h1")).toHaveText(story);
	await expect(page).toHaveURL(new URL(path, page.url()).href);
	await expect(page.locator("[data-version]:visible")).toHaveAttribute(
		"data-version",
		"A2",
	);
});
test("local only audio and usable words when persistent storage is blocked", async ({
	page,
}) => {
	await page.addInitScript(() => {
		Object.defineProperty(window, "speechSynthesis", { value: undefined });
		Object.defineProperty(window, "localStorage", {
			get: () => {
				throw new Error("blocked");
			},
		});
	});
	await page.goto("./");
	await page.locator("#listen").click();
	await expect(
		page.getByRole("status").filter({ hasText: "Stimme" }),
	).toBeVisible();
	await page.locator(".term:visible").first().click();
	await page.getByText("Speichern", { exact: true }).click();
	await expect(page.locator("#word-status")).toContainText("Schließen", {
		timeout: 1000,
	});
});
test("two tabs keep each other's saved senses", async ({ page, context }) => {
	const other = await context.newPage();
	for (const tab of [page, other]) await tab.goto("./");
	for (const [tab, index] of [
		[page, 0],
		[other, 1],
		[page, 2],
	] as const) {
		await tab.locator(".term:visible").nth(index).click();
		await tab.getByText("Speichern", { exact: true }).click();
		await tab.keyboard.press("Escape");
	}
	await page.goto("./woerter/");
	await expect(page.locator(".entry")).toHaveCount(3, { timeout: 1000 });
});
test("a missed edition shows the real date", async ({ page }) => {
	await page.clock.setFixedTime(new Date("2026-12-21T16:00:00Z"));
	await page.goto("./");
	await expect(page.locator(".edition")).toContainText(
		"Letzte Ausgabe vom 20. Dezember 2026",
		{ timeout: 1000 },
	);
});
test("day overview shows five fixed levels and permanent links", async ({
	page,
}) => {
	await page.goto("./2026/12/20/");
	await expect(page.locator(".row .story-level")).toHaveText([
		"A2",
		"A2",
		"B1",
		"B1",
		"B2",
	]);
	await page.locator(".row").last().click();
	await expect(page.locator(".story-level")).toHaveText("B2");
	await expect(page.locator(".story")).toHaveCount(1);
});
test("a labelled sense shows its label but is pronounced as the plain word", async ({
	page,
}) => {
	await page.addInitScript(() => {
		const spoken: string[] = [];
		Object.assign(window, {
			spoken,
			SpeechSynthesisUtterance: class {
				voice: unknown;
				lang = "";
				rate = 1;
				constructor(public text: string) {}
			},
		});
		Object.defineProperty(window, "speechSynthesis", {
			value: {
				getVoices: () => [{ localService: true, lang: "de-DE" }],
				speak: (u: SpeechSynthesisUtterance) => spoken.push(u.text),
				cancel: () => {},
				pause: () => {},
				resume: () => {},
				paused: false,
			},
		});
	});
	await page.goto("./2026/12/20/eine-bank-zieht-um/");
	await page.locator(".term:visible", { hasText: /^Bank$/ }).first().click();
	const dialog = page.getByRole("dialog");
	await expect(dialog.locator("h2")).toHaveText("Bank (Geld)");
	await page.locator("#pronounce").click();
	expect(
		await page.evaluate(() => (window as unknown as { spoken: string[] }).spoken),
	).toEqual(["Bank"]);
	await dialog.getByText("Speichern", { exact: true }).click();
	await page.keyboard.press("Escape");
	await page.getByRole("link", { name: "Wörter", exact: true }).click();
	await expect(page.locator("main")).toContainText("Bank (Geld)");
});
test("keeps the story number on one line next to a long headline", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("./2026/12/20/");
	const number = page.locator(".row .number").first();
	const before = (await number.boundingBox())!.height;
	await page.locator(".row div").first().evaluate((el) => {
		el.firstChild!.textContent =
			"Ins Hallenbad Falkenried geht es nur durch den Seiteneingang und über den Mühlenweg";
	});
	expect((await number.boundingBox())!.height).toBeLessThanOrEqual(before + 1);
});
