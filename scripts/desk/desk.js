const $ = (s) => document.querySelector(s);
const body = $("#body"),
	note = $("#note"),
	panel = $("#panel");
const labels = {
	open: "Entwurf",
	checked: "Geprüft",
	rejected: "Zurückgestellt",
};
let index = 0,
	tab = "facts",
	busy = false;
function add(parent, tag, text) {
	const element = document.createElement(tag);
	element.textContent = text;
	parent.append(element);
	return element;
}
function termTitle({ surface, senseLabel }) {
	return senseLabel ? `${surface} (${senseLabel})` : surface;
}
function link(text, url) {
	const a = add(panel, "a", `${text} ↗`);
	a.href = url;
	a.target = "_blank";
	a.rel = "noopener noreferrer";
}
function start({ articles, source, demo, releases = null }) {
	const current = () => articles[index];
	const dirty = () =>
		body.value !== current().text || note.value !== current().note;
	$("#edition").textContent = demo ? "Fiktive Ausgabe" : "Probeausgabe";
	$("#date").textContent = new Date(current().date).toLocaleDateString(
		"de-DE",
		{ dateStyle: "long", timeZone: "UTC" },
	);
	$("#source").hidden = !source && releases === null;
	$("#compare").hidden = !current().previous;
	if (current().previous) {
		tab = "compare";
		$("#edition").textContent = demo
			? "Fiktive Ausgabe · Überarbeitung"
			: "Überarbeitung";
		$("main").classList.add("revision");
	}
	function counts(q) {
		if (!q.source)
			return `Hinweise · Text ${q.tips.length} · Wortschatz ${q.vocabulary?.length ?? "–"}`;
		return `Quelle ${q.source.length} · Sprache ${q.language.length} · Didaktik ${q.teaching.length}`;
	}
	function advice(box, q) {
		for (const [name, list] of [
			["Quellentreue", q.source],
			["Sprachqualität", q.language ?? q.tips],
			["Didaktische Qualität", q.teaching ?? q.vocabulary],
		]) {
			if (!list) continue;
			add(box, "h2", name);
			if (!list.length) add(box, "small", "Keine automatischen Hinweise");
			for (const tip of list) add(box, "p", tip);
		}
	}
	function showQuality() {
		const a = current();
		const q = a.quality;
		const changed = body.value !== a.text;
		const status = $("#checks");
		status.replaceChildren();
		const result = changed
			? "Prüfung nach dem Speichern"
			: a.warnings.length || q.automatic === "blocked"
				? "Automatische Prüfung blockiert"
				: q.automatic === "passed"
					? "Automatische Prüfungen bestanden"
					: "Automatische Hinweise prüfen";
		for (const [text, ok] of [
			[result, !changed && q.automatic === "passed"],
			[
				!dirty() && a.status === "checked"
					? "Redaktionell geprüft"
					: !dirty() && a.status === "rejected"
						? "Redaktionell zurückgestellt"
						: "Redaktionelle Prüfung ausstehend",
				!dirty() && a.status === "checked",
			],
			[
				a.rightsApproved
					? "Quellenrechte freigegeben"
					: a.manualReuseReviewed
						? "Manuelle Nachnutzung geprüft · Keine automatische Freigabe"
						: "Veröffentlichungsrechte ungeklärt",
				a.rightsApproved,
			],
		])
			add(status, "small", text).className = ok ? "ok" : "pending";
		$("#quality summary").textContent = changed
			? "Details nach dem Speichern"
			: counts(q);
		const box = $("#advice");
		box.replaceChildren();
		if (changed) return;
		add(
			box,
			"p",
			`${q.sentences} Sätze · Ø ${q.average.toLocaleString("de-DE")} Wörter pro Satz`,
		);
		advice(box, q);
		add(
			box,
			"small",
			"Automatische Hinweise sind unvollständig. Fakten, Grammatik und Sprachniveau selbst prüfen.",
		);
	}
	function showTab(name) {
		tab = name;
		panel.replaceChildren();
		for (const button of document.querySelectorAll(".tabs button"))
			button.setAttribute("aria-pressed", String(name === button.id));
		const a = current();
		if (name === "compare" && a.previous) {
			const old = a.previous;
			add(panel, "h2", `Vorherige Fassung · ${old.title}`);
			add(panel, "p", old.text).className = "original";
			add(panel, "small", counts(old.quality));
			advice(panel, old.quality);
			add(panel, "h2", "Lernwörter vorher");
			add(panel, "p", old.terms.map(termTitle).join(" · "));
			add(panel, "h2", "Lernwörter jetzt");
			add(panel, "p", a.terms.map(termTitle).join(" · "));
			if (old.note) {
				const notes = add(panel, "details", "");
				add(notes, "summary", "Bisherige interne Notiz");
				add(notes, "p", old.note).className = "prior-note";
			}
			return;
		}
		if (name === "source") {
			if (releases !== null) {
				add(panel, "h2", "Destatis · Letzte 24 Stunden");
				add(
					panel,
					"p",
					"Pressemitteilungen des Statistischen Bundesamtes. Inhalt und Rechte einzeln prüfen.",
				);
				if (!releases.length)
					add(panel, "p", "Keine neuen Meldungen beim Abruf.");
				for (const release of releases) {
					link(release.title, release.url);
					add(
						panel,
						"small",
						`${new Date(release.publishedAt).toLocaleString("de-DE", {
							timeZone: "Europe/Berlin",
						})} · Berlin`,
					);
				}
				link(
					"Nutzungsbedingungen",
					"https://www.destatis.de/DE/Service/Impressum/copyright-allgemein.html",
				);
			}
			if (!source) return;

			add(panel, "h2", "Eurostat · Deutschland");
			add(
				panel,
				"p",
				"Eigenständige Recherche. Kein bestätigtes Veröffentlichungsdatum.",
			);
			for (const fact of source.facts) {
				add(panel, "p", fact.statement);
				add(panel, "small", fact.locator);
			}
			add(panel, "p", source.attribution);
			link("Datensatz", source.url);
			link("Nutzungsbedingungen", source.licenseUrl);
			add(
				panel,
				"small",
				`Datenstand ${new Date(source.updated).toLocaleString("de-DE")}`,
			);
			return;
		}
		if (name === "terms") {
			for (const t of a.terms) {
				add(panel, "h2", termTitle(t));
				add(panel, "p", t.definition);
				for (const example of t.examples) add(panel, "p", example);
				add(panel, "small", t.forms);
				if (t.reference)
					link(`Wortquelle · ${t.reference.publisher}`, t.reference.url);
			}
			return;
		}
		for (const f of a.facts) {
			const certainty = {
				confirmed: "Bestätigt",
				planned: "Geplant",
				estimated: "Schätzung",
				disputed: "Strittig",
			};
			add(
				panel,
				"h2",
				(f.core
					? "Kernaussage"
					: a.factIds.includes(f.id)
						? "Weitere Angabe"
						: "Hintergrund") +
					" · " +
					certainty[f.certainty],
			);
			add(panel, "p", f.statement);
			for (const rule of f.constraints ?? []) {
				add(
					panel,
					"small",
					`${rule.subject ? `Im selben Satz wie „${rule.subject}“` : "Erforderliche Aussage"} · ${rule.anyOf.join(" / ")}`,
				);
			}
			for (const [label, values] of [
				["Überschrift", f.headlineAnyOf],
				["Amtliche Namen", f.officialNames],
				["Lernwörter", f.learningWords],
			])
				if (values) add(panel, "small", `${label} · ${values.join(" / ")}`);
			add(panel, "small", f.locator);
		}
		for (const s of a.sources) {
			add(panel, "p", s.attribution);
			add(
				panel,
				"small",
				s.publishedAt.length === 10
					? `Quelle vom ${s.publishedAt} · Uhrzeit unbekannt`
					: `Quelle vom ${new Date(s.publishedAt).toLocaleString("de-DE", { timeZone: "Europe/Berlin" })} · Berlin`,
			);
			add(panel, "p", s.changes);
			link("Originalquelle", s.url);
			link("Nutzungsbedingungen", s.licenseUrl);
		}
	}
	function update() {
		const a = current();
		showQuality();
		$("#reading").textContent = body.value;
		$("#export").hidden =
			dirty() || a.status !== "checked" || a.warnings.length > 0;
		$("#export").href = `/export/${a.id}/${a.version}`;
		const blockers = a.sourceBlockers ?? [];
		$("#checked").disabled =
			blockers.length > 0 || (!dirty() && a.warnings.length > 0);
		const n =
			body.value.match(
				/[\p{L}\p{M}\d]+(?:[-‑][\p{L}\p{M}\d]+|(?<=\d)[.,]\d+)*/gu,
			)?.length ?? 0;
		$("#count").textContent = `${n} Wörter · Ziel ${a.limits.join("–")}`;
		$("#message").textContent = dirty() ? "Ungespeichert" : "";
		$("#warnings").textContent = [
			...(body.value === a.text ? a.warnings : blockers),
			...(blockers.length
				? [
						"Bitte zuerst Belege, Titel oder Lernwörter korrigieren. Änderungen am Text allein reichen nicht.",
					]
				: []),
		].join(" · ");
		// Draft of the generator: the claim check is the one hint no other check gives.
		const box = $("#generator");
		box.replaceChildren();
		if (a.generator) {
			add(box, "b", "Entwurf vom Generator · offene Punkte und Belegprüfung");
			for (const open of a.generator.open) add(box, "div", open);
			for (const issue of a.generator.claimIssues)
				add(box, "div", `Belegprüfung · ${issue}`);
			add(
				box,
				"small",
				a.generator.claimIssues.length
					? "Die Prüfung vergleicht jeden Satz mit einem Ausschnitt der Meldung. Gemeldete Sätze gegen die Meldung lesen."
					: "Keine Meldung der Belegprüfung. Das heißt nicht, dass nichts fehlt: Weggelassene Einschränkungen findet sie nicht.",
			);
		}
		$("#state").textContent = dirty() ? "In Bearbeitung" : labels[a.status];
	}
	function render() {
		const nav = $("nav");
		nav.replaceChildren();
		const checked = articles.filter((a) => a.status === "checked").length;
		$("#progress").max = articles.length;
		$("#progress").value = checked;
		$("#summary").textContent = `${checked} von ${articles.length} geprüft`;
		articles.forEach((item, i) => {
			const b = add(nav, "button", "");
			add(b, "small", `${item.level} · ${labels[item.status]}`);
			b.append(item.title);
			b.setAttribute("aria-current", String(i === index));
			b.onclick = () => {
				if (
					busy ||
					index === i ||
					(dirty() && !confirm("Ungespeicherte Änderungen verwerfen?"))
				)
					return;
				index = i;
				render();
			};
		});
		const a = current();
		const contact = $("#contact");
		contact.replaceChildren();
		for (const f of a.facts)
			if (f.contact && a.factIds.includes(f.id)) {
				add(contact, "b", `Kontakt · ${f.contact.recipient}`);
				add(contact, "div", f.contact.email);
				add(contact, "small", f.contact.notice);
			}
		$("h1").textContent = a.title;
		$("#level").textContent = a.level;
		body.value = a.text;
		note.value = a.note;
		update();
		showTab(tab);
	}
	async function save(status) {
		if (busy) return;
		busy = true;
		const { id, version } = current();
		const edit = { id, version, status, text: body.value, note: note.value };
		try {
			const res = await fetch("/save", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(edit),
			});
			if (!res.ok)
				throw Error(
					"Speichern fehlgeschlagen. Bitte Text sichern und neu laden.",
				);
			articles[index] = await res.json();
			render();
			$("#message").textContent = "Lokal gespeichert";
		} catch (e) {
			$("#message").textContent = e.message;
		} finally {
			busy = false;
			body.readOnly = note.readOnly = false;
		}
	}
	for (const b of document.querySelectorAll("footer button"))
		b.onclick = async () => {
			if (busy) return;
			body.readOnly = note.readOnly = true;
			if (b.id === "checked" && dirty()) {
				const prev = current().version;
				await save("open");
				if (current().version === prev || current().warnings.length) return;
				body.readOnly = note.readOnly = true;
			}
			await save(b.id);
		};
	for (const b of document.querySelectorAll(".tabs button"))
		b.onclick = () => showTab(b.id);
	$("#preview").onclick = () => {
		body.hidden = !body.hidden;
		$("#reading").hidden = !body.hidden;
		$("#preview").textContent = body.hidden ? "Bearbeiten" : "Leseansicht";
	};
	body.oninput = note.oninput = update;
	window.onbeforeunload = (e) => {
		if (dirty() || busy) {
			e.preventDefault();
		}
	};
	render();
	$("main").hidden = false;
}
fetch("/data")
	.then((r) => r.json())
	.then(start)
	.catch(() => {
		$("#error").textContent = "Die Ausgabe konnte nicht geladen werden.";
	});
