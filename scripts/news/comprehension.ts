import type { Article } from "../../src/lib/content.ts";

// Invented examples only. Keep the trial independent of the private desk.
function packet(
	slug: string,
	level: Article["level"],
	statement: string,
	constraints?: Article["facts"][number]["constraints"],
) {
	return {
		slug,
		id: `test-${slug}`,
		level,
		terms: [],
		factIds: ["f1"],
		facts: [
			{
				id: "f1",
				sourceId: "musterblatt",
				locator: "Übung",
				core: true,
				certainty: "confirmed" as const,
				statement,
				...(constraints ? { constraints } : {}),
			},
		],
	};
}

export const comprehension = [
	packet(
		"sternwarte",
		"A2",
		"Am Freitag öffnet die Sternwarte in Waldhafen für Familien. Um 18 Uhr zeigt eine Mitarbeiterin im Saal Bilder vom Mond. Um 19 Uhr geht die Gruppe auf das Dach. Bei klarem Himmel können alle durch ein Fernrohr schauen. Bei Regen bleibt die Gruppe im Saal und sieht einen Film. Der Besuch ist kostenlos. Die Sternwarte bittet um Anmeldung per Telefon bis Donnerstag. Kinder kommen mit einem Erwachsenen.",
	),
	packet(
		"pflanzen",
		"A2",
		"Die Stadtgärtnerei in Mooswinkel verschenkt am Samstag junge Pflanzen. Am Tor zum Stadtpark gibt es von 9 bis 11 Uhr zwei Tomatenpflanzen pro Person. Eine Anmeldung ist nicht nötig. Jede Person bringt eine Tasche oder einen Karton mit. Die Pflanzen stehen in kleinen Töpfen. Ab 11 Uhr verteilt die Gärtnerei die übrigen Pflanzen ohne feste Grenze. Das Angebot endet, sobald alle Pflanzen weg sind. Die Gärtnerei verkauft dort keine Pflanzen.",
		[{ subject: "Tomatenpflanzen", anyOf: ["von 9 bis 11 Uhr"] }],
	),
	packet(
		"schulweg",
		"B1",
		"Die Stadt Auenfels hat im Mai 2026 alle Kinder ihrer Grundschulen nach ihrem üblichen Schulweg gefragt. 35 Prozent der befragten Kinder gehen zu Fuß. Im Mai 2025 waren es 30 Prozent. Der Anteil ist um 5 Prozentpunkte gestiegen. Prozentpunkte messen den Abstand zwischen zwei Prozentwerten. Jedes Kind durfte nur eine Antwort geben. Bei mehreren Verkehrsmitteln zählte der längste Teil des Weges. Die Stadt hat keine Gründe für die Veränderung erfragt. Kinder an weiterführenden Schulen nahmen nicht teil.",
		[
			{
				subject: "35 Prozent",
				anyOf: [
					"der befragten Kinder",
					"der befragten Grundschulkinder",
					"der Befragten",
				],
			},
		],
	),
	packet(
		"ausleihe",
		"B1",
		"Die Stadtbücherei in Birkenort hat 2026 insgesamt 12000 Bücher ausgeliehen. Im Vorjahr waren es 15000 Bücher, im Durchschnitt der fünf Jahre davor 10000 Bücher. 2026 waren es also 20 Prozent weniger als 2025, aber 20 Prozent mehr als im Durchschnitt dieser fünf Jahre. Jede Ausleihe zählt einzeln. Ein Buch kann daher mehrmals in der Statistik erscheinen. Verlängerungen zählen nicht. Die Zweigstelle am Bahnhof hatte mehr Bücher im Regal als die im Süden. Im Süden wurden aber mehr Bücher ausgeliehen. Die Statistik nennt keine Gründe.",
		[
			{
				subject: "mehr Bücher im Regal",
				anyOf: [
					"am Bahnhof hatte mehr Bücher im Regal als die Zweigstelle im Süden",
					"am Bahnhof standen mehr Bücher im Regal als in der Zweigstelle im Süden",
				],
			},
			{ anyOf: ["keine Gründe", "keinen Grund", "Gründe sind unbekannt"] },
		],
	),
	packet(
		"zahlungsverkehr",
		"B2",
		"Die Banken im erfundenen Land Talmark melden für 2026 Zahlungen im Wert von 1 Billion Euro. Eine Billion entspricht tausend Milliarden. Die Statistik erfasst nur Zahlungen im Inland und schließt Bargeld aus. Die Angaben beziehen sich auf den Wert der Zahlungen, nicht auf ihre Anzahl. Nach Zahlungsart entfallen 60 Prozent des Gesamtwerts auf Überweisungen, 30 Prozent auf Kartenzahlungen und die übrigen 10 Prozent auf Lastschriften. Bei einer Lastschrift zieht der Empfänger mit Zustimmung des Zahlers Geld vom Konto ein. Nach Auftraggebern entfallen 45 Prozent des Gesamtwerts auf private Haushalte und 55 Prozent auf Unternehmen. Ein Haushalt besteht aus einer oder mehreren Personen, die zusammen wirtschaften. Die Überweisung einer Familie für ihre Miete zählt sowohl zu den Überweisungen als auch zu den Zahlungen privater Haushalte. Die Anteile aus den beiden Gruppen lassen sich deshalb nicht addieren.",
		[
			{
				anyOf: [
					"nicht addieren",
					"nicht zusammenzählen",
					"nicht addiert werden",
				],
			},
		],
	),
];

// Independent fictional dates for the positive path. Never resolve a weekday
// against the edition date or mutate the undated negative cases.
export const datedEvents = comprehension.slice(0, 2).map((article) => ({
	...article,
	id: `${article.id}-dated`,
	facts: article.facts.map((f) => ({
		...f,
		statement: f.statement
			.replace("Am Freitag", "Am 8. Januar 2027")
			.replace("bis Donnerstag", "bis 7. Januar 2027")
			.replace("am Samstag", "am 8. Mai 2027"),
	})),
}));

// A separate fictional edition for measuring first drafts without editorial edits.
function fieldStory(
	slug: string,
	level: Article["level"],
	statement: string,
	learningWords: string[],
	rules: Partial<
		Pick<
			Article["facts"][number],
			"constraints" | "certainty" | "officialNames"
		>
	> = {},
) {
	const a = packet(slug, level, statement);
	return {
		...a,
		facts: a.facts.map((f) => ({ ...f, learningWords, ...rules })),
	};
}
export const fieldTrial = [
	fieldStory(
		"fundbuero",
		"A2",
		"Das Fundbüro in Kieseltal zieht um. Ab dem 4. Januar 2027 ist es im Rathaus. Der Eingang liegt am Brunnen. Das Büro ist im ersten Stock. Es gibt einen Aufzug. Am alten Ort am Hafen bleibt nur ein Briefkasten. Dort kann man keine Sachen mehr abholen. Wer etwas verloren hat, kann im Rathaus danach fragen. Zum Abholen braucht man einen Ausweis. Ein Termin ist nicht nötig.",
		["Fundbüro", "Ausweis"],
	),
	fieldStory(
		"backtag",
		"A2",
		"Am 16. Januar 2027 backen Kinder in der Mühle von Lindental Brot. Der Kurs beginnt um 10 Uhr und endet um 12 Uhr. Die Kinder bringen eine Schürze mit. Mehl und Wasser gibt es in der Mühle. Die Kinder kneten den Teig mit den Händen. Eine Bäckerin zeigt ihnen alle Schritte. Am Ende nimmt jedes Kind ein Brot mit nach Hause. Eltern melden ihre Kinder bis zum 12. Januar 2027 telefonisch an.",
		["Teig", "Schürze"],
		{ constraints: [{ anyOf: ["12. Januar 2027"] }] },
	),
	fieldStory(
		"faehre",
		"B1",
		"Die Gemeinde Schilfheim plant für den Sommer 2027 eine Fähre zwischen dem Bahnhof und der Insel. Der Gemeinderat hat dafür noch kein Geld bewilligt. Im April will er über die Kosten entscheiden. Der Verein Inselleben hat die Verbindung vorgeschlagen. Bisher erreichen Besucher die Insel nur über eine Brücke im Norden. Die Fähre soll auch Fahrräder mitnehmen. Autos sollen weiter die Brücke nutzen. Im Sommer 2024 hat der Verein am Westufer ein Boot für Fußgänger getestet. Damals fuhr es nur bis zum Hafen. Die Insel gehörte nicht zur Strecke.",
		["Fähre"],
		{
			certainty: "planned",
			constraints: [
				{ subject: "2024", anyOf: ["Westufer"] },
				{
					anyOf: [
						"noch kein Geld",
						"noch nicht bewilligt",
						"Finanzierung ist offen",
					],
				},
			],
		},
	),
	fieldStory(
		"apfelernte",
		"B1",
		"Die Obstbauern im Tal der Lerche erwarten für 2027 eine Ernte von rund 820 Tonnen Äpfeln. Das ist eine vorläufige Hochrechnung. Dafür haben 20 Betriebe im August freiwillig gemeldet, wie viele Äpfel an ausgewählten Bäumen hängen. Der Obstverband hat mit diesen Angaben die Menge für das ganze Tal geschätzt. Im Vorjahr haben die Betriebe 810 Tonnen geerntet. Die Menge bleibt damit voraussichtlich fast gleich. Die Ernte beginnt im September. Bis dahin kann ein Sturm noch Äpfel von den Bäumen reißen. Die endgültigen Zahlen veröffentlicht der Verband im November.",
		["Hochrechnung", "Ernte"],
		{ certainty: "estimated", constraints: [{ anyOf: ["freiwillig"] }] },
	),
	fieldStory(
		"werkstatt",
		"B2",
		"Die Werkstatt in Moorwinkel hat im ersten Halbjahr 2027 insgesamt 600 Reparaturen abgeschlossen. Im gleichen Zeitraum des Vorjahres waren es 500. Das geht aus dem Bericht der Gemeinde zum Programm „Technik im Viertel“ hervor. Die Werkstatt zählt jedes reparierte Gerät einzeln. Wer einen Toaster und eine Lampe bringt, erscheint deshalb mit zwei Reparaturen in der Statistik. Wie viele verschiedene Personen das Angebot genutzt haben, erfasst die Gemeinde nicht. Von den 600 Reparaturen entfielen 240 auf Küchengeräte. Bei 180 der 600 Reparaturen musste die Werkstatt ein Ersatzteil bestellen. Ein Toaster mit einem neuen Schalter kann in beiden Gruppen vorkommen. Wie oft sich die Gruppen überschneiden, ist unbekannt. Die beiden Zahlen lassen sich daher nicht addieren, um die Zahl der betroffenen Geräte zu ermitteln. Erfolglose Versuche fehlen in der Statistik.",
		["Ersatzteil", "Reparaturen"],
		{
			officialNames: ["Technik im Viertel"],
			constraints: [
				{
					anyOf: [
						"nicht addieren",
						"nicht zusammenzählen",
						"nicht addiert werden",
					],
				},
			],
		},
	),
];

export type TrialOutcome = {
	drafts: number;
	accepted: boolean;
	status: string;
};
export function summarizeTrial(rows: TrialOutcome[]) {
	return {
		stories: rows.length,
		firstDraftAccepted: rows.filter((r) => r.drafts === 1 && r.accepted).length,
		firstPassManual: rows.filter((r) => r.drafts === 1 && r.status === "manual")
			.length,
		repairedManual: rows.filter((r) => r.drafts === 2 && r.status === "manual")
			.length,
		held: rows.filter((r) => r.status === "held").length,
	};
}
