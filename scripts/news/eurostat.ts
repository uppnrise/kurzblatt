import { z } from "zod";
import { boundedJson } from "./model.ts";

export const endpoint =
	"https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/une_rt_m?lang=DE&geo=DE&unit=PC_ACT&sex=T&age=TOTAL&s_adj=SA&freq=M&lastTimePeriod=6";
const filters = {
	freq: "M",
	s_adj: "SA",
	age: "TOTAL",
	unit: "PC_ACT",
	sex: "T",
	geo: "DE",
};
const series = z.object({
	version: z.literal("2.0"),
	class: z.literal("dataset"),
	source: z.literal("ESTAT"),
	extension: z.object({ id: z.literal("UNE_RT_M") }),
	updated: z.string(),
	id: z.array(z.string()),
	size: z.array(z.number()),
	dimension: z.record(
		z.string(),
		z.object({
			category: z.object({
				index: z.record(z.string(), z.number().int().nonnegative()),
			}),
		}),
	),
	value: z.record(z.string(), z.number().min(0).max(100)),
	status: z.record(z.string(), z.string()).optional(),
});
export function packet(raw: unknown, now: Date) {
	const d = series.parse(raw);
	const times = Object.entries(d.dimension.time.category.index).sort(
		([a], [b]) => b.localeCompare(a),
	);
	const updated = Date.parse(d.updated);
	if (
		!Number.isFinite(updated) ||
		updated > now.valueOf() ||
		d.id.join() !== [...Object.keys(filters), "time"].join() ||
		d.size.join() !== [1, 1, 1, 1, 1, 1, times.length].join() ||
		times.length > 6 ||
		times.some(
			([month, i], n) =>
				!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || i !== times.length - n - 1,
		) ||
		Object.entries(filters).some(([name, code]) => {
			const index = d.dimension[name].category.index;
			return Object.keys(index).length !== 1 || index[code] !== 0;
		})
	)
		throw Error("Unerwartete Datenreihe");
	const available = times.filter(([, i]) => Object.hasOwn(d.value, i));
	const [latest, prior] = available;
	if (
		!latest ||
		!prior ||
		latest[1] - prior[1] !== 1 ||
		available.length !== Object.keys(d.value).length
	)
		throw Error("Datenlücke");
	const start = new Date(`${latest[0]}-01T00:00Z`);
	const previous = new Date(start);
	previous.setUTCMonth(start.getUTCMonth() - 1);
	if (
		previous.toISOString().slice(0, 7) !== prior[0] ||
		start.valueOf() > updated ||
		now.valueOf() - start.valueOf() > 120 * 86400000
	)
		throw Error("Bezugszeitraum prüfen");
	const facts = [latest, prior].map(([month, i]) => {
		if (d.status?.[i]) throw Error("Kennzeichnung prüfen");
		const label = new Date(`${month}-01T00:00Z`).toLocaleDateString("de-DE", {
			month: "long",
			year: "numeric",
			timeZone: "UTC",
		});
		const rate = d.value[i].toLocaleString("de-DE", {
			minimumFractionDigits: 1,
			maximumFractionDigits: 10,
		});
		return {
			locator: `UNE_RT_M · DE · SA · PC_ACT · ${month}`,
			statement: `Im ${label} lag die saisonbereinigte Arbeitslosenquote in Deutschland bei ${rate} Prozent der Erwerbspersonen.`,
		};
	});
	return {
		period: latest[0],
		facts,
		publishedAt: null,
		updated: d.updated,
		accessedAt: now.toISOString(),
		url: "https://ec.europa.eu/eurostat/databrowser/view/une_rt_m/default/table?lang=de",
		licenseUrl: "https://ec.europa.eu/eurostat/help/copyright-notice",
		attribution: `Quelle: Eurostat, 10.2908/UNE_RT_M, abgerufen am ${now.toLocaleDateString("de-DE", { timeZone: "Europe/Berlin" })}. Auswahl und Formulierung durch kurzblatt. Eurostat ist für diese Bearbeitung nicht verantwortlich.`,
	};
}
export async function research() {
	const response = await fetch(endpoint, {
		redirect: "error",
		signal: AbortSignal.timeout(15000),
	});
	return packet(await boundedJson(response, 262144), new Date());
}
