import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4338/kurzblatt/";
export default defineConfig({
	testDir: "./e2e",
	use: { baseURL },
	projects: [
		{
			name: "chromium",
			use: {
				browserName: "chromium",
				channel: process.env.CI ? "chromium" : "chrome",
			},
		},
		{ name: "firefox", use: { browserName: "firefox" } },
		{ name: "webkit", use: { browserName: "webkit" } },
	],
	webServer: {
		command: "pnpm preview --host 127.0.0.1 --port 4338 --ignore-lock",
		url: baseURL,
		reuseExistingServer: false,
	},
});
