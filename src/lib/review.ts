import { z } from "zod";
export function reviewRoot(env: Record<string, string | undefined>) {
	if (env.KURZBLATT_REVIEW !== "1") return null;
	if (env.CI || env.KURZBLATT_RELEASE === "1")
		throw Error("Entwürfe sind nur lokal verfügbar.");
	if (env.KURZBLATT_V91 !== undefined) {
		if (env.KURZBLATT_V9 !== undefined) throw Error("Nur eine Fassung wählen.");
		return `.review/issues/${z.iso.date().parse(env.KURZBLATT_V91)}/v9.1`;
	}
	if (env.KURZBLATT_V9 !== undefined)
		return `.review/issues/${z.iso.date().parse(env.KURZBLATT_V9)}/v9`;
	return env.KURZBLATT_DAILY === "1" ? ".review/daily" : ".review";
}
