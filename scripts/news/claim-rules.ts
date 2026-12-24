// Editor-authored checks for the five synthetic packets. All patterns in a row
// must match. These are omission signals, not proof of semantic equivalence.
type Rule = {
	hint?: string;
	required?: string[];
	must: RegExp[];
	block?: RegExp;
	avoid?: RegExp;
};
const rule = (...must: RegExp[]): Rule => ({ must });
const packets: Record<string, Record<string, Rule[]>> = {
	fundbuero: {
		f1: [
			{
				must: [/umzug|zieht.*um|umzieh|wechselt.*standort/iu],
				avoid: /nach Kieseltal/iu,
				hint: "Das Fundbüro in Kieseltal wechselt den Standort. Kieseltal ist kein neues Ziel.",
			},
			rule(/Januar/u, /Rathaus/u),
			rule(/Eingang/u, /Brunnen/u),
			rule(/ersten? Stock|erste[nr]? Etage/iu, /Aufzug/u),
		],
		f2: [
			rule(/Briefkasten/u, /Hafen/u, /nur/u),
			rule(/keine|nichts/iu, /abhol|abgeholt/iu),
		],
		f3: [
			rule(/verlor/iu, /frag/iu, /Rathaus/u),
			{ must: [/abholen|Abholung/iu], avoid: /nachfrag|auskunft|kein|nicht/iu },
			rule(/Termin/u, /kein|nicht|ohne/iu),
		],
	},
	backtag: {
		f1: [
			{ must: [/Kinder/u, /Brot/u, /Mühle/u], block: /kurs/iu },
			rule(/Januar/u, /Uhr/u),
		],
		f2: [
			rule(/mitbring|bring.*mit|mitzubr/iu),
			rule(/Mehl/u, /Wasser/u),
			rule(/Bäckerin/u, /zeig|erklär|anleit|leitet/iu),
			rule(/knet/iu, /Hand|Händen/u),
			rule(
				/Brot/u,
				/jedes Kind|pro Kind|jedem Kind/iu,
				/Hause|mitnehm|nimmt.*mit/iu,
			),
		],
		f3: [
			{
				must: [
					/Eltern/u,
					/\bKind(?:er)?\b/u,
					/telefon|anruf/iu,
					/bis/iu,
					/Januar/u,
				],
				avoid: /\bsich\b/iu,
				hint: "Die Eltern melden ihre Kinder an, nicht sich selbst.",
			},
		],
	},
	faehre: {
		f1: [
			rule(/Sommer/u, /Bahnhof/u, /Insel/u, /plan|soll|will/iu),
			rule(/Gemeinderat/u, /kein|nicht/iu, /Geld|Mittel/u),
			rule(/Kosten/u, /April/u, /entscheid/iu),
		],
		f2: [
			rule(/Inselleben/u, /vorsch|vorgesch/iu),
			rule(/Brücke/u, /Norden/u, /einzig|nur/iu),
		],
		f3: [rule(/Fahrr/iu, /plan|soll|vorgesehen/iu), rule(/Auto/u, /Brücke/u)],
		f4: [
			{
				must: [/Sommer/u, /Westufer/u, /versuch|test|probier/iu],
				avoid: /gescheitert|erfolgreich/iu,
			},
			{
				must: [/\bBoot\b/u, /Fußgänger/u, /nur (?:bis )?zum Hafen/iu],
				avoid: /Fähre|nur für Fußgänger/u,
				hint: "Die Strecke endete am Hafen. Verwende nur bis zum Hafen.",
			},
			rule(/Insel/u, /nicht|kein/iu),
		],
	},
	apfelernte: {
		f1: [
			rule(/Obstbauern/u, /Tonnen/u, /Äpfel/u, /etwa|rund|ungefähr/iu),
			rule(/vorläufig/iu),
		],
		f2: [
			rule(/August/u, /Betrieb/u, /\bfreiwillig/iu),
			rule(/Äpfel/u, /ausgewählt/iu, /Bäum/u),
			rule(/Obstverband/u, /schätz/iu, /Tal/u),
		],
		f3: [
			rule(/Vorjahr|letzten Jahr|vergangenen Jahr/iu, /Tonnen/u),
			rule(/fast|nahezu|kaum/iu, /verändert|gleich|änder/iu),
		],
		f4: [
			rule(/September/u, /Ernte/u),
			rule(/Sturm/u, /Äpfel/u, /kann|könn|möglich/iu),
			rule(/November/u, /endgültig/iu),
		],
	},
	werkstatt: {
		f1: [
			rule(/Programm/u, /Gemeinde/u),
			rule(/Halbjahr/u, /Werkstatt/u),
			rule(/Vorjahr|letzten Jahr|vergangenen Jahr/iu, /Zeitraum|Halbjahr/u),
		],
		f2: [
			rule(/Gerät/u, /einzeln|jedes/iu),
			rule(/Toaster/u, /Lampe/u, /zwei/iu),
			rule(/Personen|Menschen/u, /nicht|kein/iu),
		],
		f3: [
			rule(/Küchengerät/u),
			{ must: [/bestell/iu], required: ["Ersatzteil"] },
		],
		f4: [
			rule(/Toaster/u, /Schalter/u, /beiden|beide/iu),
			rule(/unbekannt|nicht bekannt|weiß man nicht/iu),
			{
				must: [/nicht (?:addieren|zusammenzählen|addiert werden)/iu],
				hint: "Die beiden Werte lassen sich wegen der Überschneidung nicht addieren.",
			},
			rule(
				/erfolglose|gescheiterte/iu,
				/ausgeschlossen|nicht|fehl|unberücksichtigt/iu,
			),
		],
	},
};
export function ruleCount(slug: string, fact: string) {
	return packets[slug]?.[fact]?.length;
}
export function ruleFor(slug: string, fact: string, index: number) {
	return packets[slug]?.[fact]?.[index];
}
