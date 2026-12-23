import { structuredTrial } from "./structured.ts";

// Synthetic editorial notes, keyed by story and evidence ID. Never read desk comments.
const packets: Record<string, Record<string, string[]>> = {
	fundbuero: {
		f1: [
			"Kieseltal · Umzug Fundbüro",
			"ab 4. Januar 2027 im Rathaus",
			"Eingang am Brunnen",
			"erster Stock, Aufzug vorhanden",
		],
		f2: [
			"alter Standort am Hafen · nur noch Briefkasten",
			"dort keine Sachen mehr abholen",
		],
		f3: [
			"Nachfragen zu verlorenen Sachen im Rathaus",
			"Ausweis zum Abholen",
			"kein Termin nötig",
		],
	},
	backtag: {
		f1: [
			"Kinderkurs · Brot backen in der Mühle von Lindental",
			"16. Januar 2027 · Beginn 10 Uhr, Ende 12 Uhr",
		],
		f2: [
			"Schürze mitbringen",
			"Mehl und Wasser vor Ort",
			"Anleitung durch Bäckerin bei jedem Schritt",
			"Kinder · Teig von Hand kneten",
			"zum Schluss ein Brot pro Kind für zu Hause",
		],
		f3: ["Anmeldung durch Eltern · telefonisch bis zum 12. Januar 2027"],
	},
	faehre: {
		f1: [
			"Gemeinde Schilfheim · Fähre Bahnhof–Insel für Sommer 2027 geplant",
			"Gemeinderat · noch kein Geld bewilligt",
			"Entscheidung über Kosten im April vorgesehen",
		],
		f2: [
			"Vorschlag des Vereins Inselleben",
			"bisher einziger Zugang für Besucher · Brücke im Norden",
		],
		f3: ["Mitnahme von Fahrrädern geplant", "Autos weiterhin über die Brücke"],
		f4: [
			"anderer Versuch des Vereins im Sommer 2024 am Westufer",
			"Boot für Fußgänger · nur bis zum Hafen",
			"Insel nicht Teil der damaligen Strecke",
		],
	},
	apfelernte: {
		f1: [
			"Obstbauern im Tal der Lerche · erwartete Ernte 2027 rund 820 Tonnen Äpfel",
			"vorläufige Hochrechnung",
		],
		f2: [
			"August · 20 Betriebe, freiwillige Meldungen",
			"Zahl der Äpfel an ausgewählten Bäumen",
			"Obstverband · Schätzung für das gesamte Tal anhand dieser Angaben",
		],
		f3: [
			"tatsächliche Ernte im Vorjahr 810 Tonnen",
			"erwartete Menge fast unverändert",
		],
		f4: [
			"Erntebeginn im September",
			"bis zum Erntebeginn möglicher Verlust von Äpfeln durch Sturm",
			"endgültige Zahlen des Verbands im November",
		],
	},
	werkstatt: {
		f1: [
			"Gemeindebericht zum Programm „Technik im Viertel“",
			"Werkstatt in Moorwinkel · erstes Halbjahr 2027 insgesamt 600 abgeschlossene Reparaturen",
			"gleicher Zeitraum im Vorjahr 500",
		],
		f2: [
			"Zähleinheit · jedes reparierte Gerät einzeln",
			"Beispiel · eine Person mit Toaster und Lampe ergibt zwei Reparaturen",
			"keine Erfassung der Anzahl verschiedener Personen durch die Gemeinde",
		],
		f3: [
			"240 von 600 Reparaturen an Küchengeräten",
			"Bestellung eines Ersatzteils durch die Werkstatt bei 180 von 600 Reparaturen",
		],
		f4: [
			"mögliche Überschneidung · Toaster mit neuem Schalter in beiden Gruppen",
			"Zahl solcher Überschneidungen unbekannt",
			"beide Werte zur Ermittlung der Gerätezahl deshalb nicht addieren",
			"erfolglose Versuche von Statistik ausgeschlossen",
		],
	},
};
export const notesTrial = structuredTrial.map((a) => ({
	...a,
	guided: true,
	notes: packets[a.slug] ?? {},
}));

const places: Record<string, string> = {
	fundbuero: "Kieseltal",
	backtag: "Lindental",
	faehre: "Schilfheim",
	apfelernte: "Tal der Lerche",
	werkstatt: "Moorwinkel",
};
export const anchoredTrial = notesTrial.map((a) => ({
	...a,
	anchored: true,
	facts: a.facts.map((f) => {
		const rules = (f.constraints ?? []).map((r) => {
			if (
				a.slug === "fundbuero" &&
				r.anyOf.includes("keine Sachen mehr abholen")
			)
				return {
					...r,
					anyOf: [
						...r.anyOf,
						"keine Sachen mehr abgeholt werden",
						"nichts mehr abgeholt werden",
					],
				};
			if (a.slug === "fundbuero" && r.anyOf.includes("kein Termin"))
				return {
					...r,
					anyOf: [
						...r.anyOf,
						"einen Termin braucht man nicht",
						"braucht man keinen Termin",
					],
				};
			if (a.slug === "apfelernte" && r.anyOf.includes("freiwillig"))
				return {
					...r,
					anyOf: [
						...r.anyOf,
						"freiwillige Meldungen",
						"freiwilligen Meldungen",
					],
				};
			if (a.slug === "werkstatt" && r.subject === "240")
				return { ...r, anyOf: [...r.anyOf, "Küchengeräten"] };
			return r;
		});
		if (a.slug === "faehre" && f.id === "f4")
			rules.push({ subject: "Boot", anyOf: ["Fußgänger"] });
		return {
			...f,
			...(f.id === "f1"
				? { officialNames: [places[a.slug], ...(f.officialNames ?? [])] }
				: {}),
			...(rules.length ? { constraints: rules } : {}),
		};
	}),
}));

// Compare windows in each draft, including ones that fail the local checks.
export function wordOverlap(
	text: string,
	a: { facts: { id: string; statement: string }[]; factIds: string[] },
) {
	function windows(value: string) {
		const words =
			value
				.normalize("NFC")
				.toLowerCase()
				.match(/[\p{L}\p{N}]+/gu) ?? [];
		return words.slice(7).map((_, i) => words.slice(i, i + 8).join(" "));
	}
	const selected = a.facts
		.filter((f) => a.factIds.includes(f.id))
		.map((f) => f.statement)
		.join(" ");
	const known = new Set(windows(selected));
	const draft = windows(text);
	return {
		matched: draft.filter((w) => known.has(w)).length,
		total: draft.length,
	};
}
