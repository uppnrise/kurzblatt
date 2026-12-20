export function publication(
	demo: boolean,
	env: Record<string, string | undefined>,
) {
	const release = env.KURZBLATT_RELEASE === "1";
	const operator = env.SITE_OPERATOR?.trim();
	const contact = env.SITE_CONTACT?.trim();
	const privacy = env.SITE_PRIVACY?.trim();
	if (release && (demo || !operator || !contact || !privacy))
		throw new Error(
			"Freigabe gesperrt. Echte Ausgabe, Betreiber, Kontakt und Datenschutz prüfen.",
		);
	return {
		description: demo
			? "Diese Vorschau enthält erfundene Übungstexte. Sie sind keine aktuellen Nachrichten."
			: "Unter jeder Meldung findest du die Quellen, die Lizenz und Hinweise zur Bearbeitung. Für die Texte nutzen wir auch künstliche Intelligenz. Dabei können Fehler entstehen.",
		operator: release
			? operator
			: "Lokale Vorschau. Die Angaben zum Betreiber folgen vor der öffentlichen Freigabe.",
		contact: release ? contact : undefined,
		privacy: release ? privacy : undefined,
	};
}
