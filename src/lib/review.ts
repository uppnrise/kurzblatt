export function reviewRoot(env: Record<string, string | undefined>) {
	if (env.KURZBLATT_REVIEW !== "1") return null;
	if (env.CI || env.KURZBLATT_RELEASE === "1")
		throw Error("Entwürfe sind nur lokal verfügbar.");
	return env.KURZBLATT_DAILY === "1" ? ".review/daily" : ".review";
}
