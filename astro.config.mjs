import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

export default defineConfig({
	site: "https://bnacar.dev",
	base: "/kurzblatt",
	trailingSlash: "always",
	vite: { plugins: [tailwindcss()] },
	devToolbar: { enabled: false },
});
