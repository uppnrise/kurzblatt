import type { Level } from "./content";
export const base = "/kurzblatt/";
export const dayPath = (date: string) => base + date.replaceAll("-", "/") + "/";
export const articleLink = (path: string, level?: Level) =>
	base + path + (level ? "?stufe=" + level : "");
export function preferredLevel(...values: unknown[]): Level {
	return (
		(values.find(
			(v) => typeof v === "string" && ["A1", "A2", "B1", "B2"].includes(v),
		) as Level) ?? "A2"
	);
}
export function monthDays(month: string) {
	const first = new Date(month + "-01T12:00Z");
	const last = new Date(first);
	last.setUTCMonth(first.getUTCMonth() + 1, 0);
	const days: (null | string)[] = Array((first.getUTCDay() + 6) % 7).fill(null);
	for (let i = 1; i <= last.getUTCDate(); i++)
		days.push(month + "-" + String(i).padStart(2, "0"));
	return days;
}
export function dateLabel(date: string, monthOnly = false) {
	return new Date(
		date + (monthOnly ? "-01" : "") + "T12:00Z",
	).toLocaleDateString("de-DE", {
		timeZone: "Europe/Berlin",
		month: "long",
		year: "numeric",
		...(monthOnly ? {} : { day: "numeric", weekday: "long" }),
	});
}
