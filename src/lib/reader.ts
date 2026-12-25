import { stop } from "./audio";
import type { Level, Term } from "./content";
import { notify, read, save } from "./preferences";

import { termLabel, wordTitle } from "./reading";
import { keep, remove, words } from "./words";

const el = (id: string) => document.getElementById(id)!;
const root = el("reader");
const path = root.dataset.path!;
const date = root.dataset.edition!;
const headline = root.querySelector("h1")!;
const dialog = el("definition") as HTMLDialogElement;

const stories = root.querySelectorAll<HTMLAnchorElement>(".progress a");
const next = el("next") || el("end");
const prev = el("prev");
const allTerms = el("all-terms");
const level = root.dataset.storyLevel as Level;
if (root.dataset.current === "true") {
	const today = new Date().toLocaleDateString("sv-SE", {
		timeZone: "Europe/Berlin",
	});
	if (date < today) {
		const label = new Date(date + "T12:00Z").toLocaleDateString("de-DE", {
			dateStyle: "long",
			timeZone: "Europe/Berlin",
		});
		root.querySelector(".edition a")!.textContent =
			"Letzte Ausgabe vom " + label;
	}
	const current = read<{ date: string; last: string; visited: string[] }>(
		"current",
		{ date, last: "", visited: [] },
	);
	const last = Array.from(stories).find((a) => a.pathname === current.last);
	if (
		root.dataset.home === "true" &&
		current.date === date &&
		last &&
		last.pathname !== path
	) {
		location.replace(last.href);
	} else {
		const visited =
			current.date === date && Array.isArray(current.visited)
				? current.visited
				: [];
		save("current", {
			date,
			last: path,
			visited: [...new Set([...visited, path])],
			completed: false,
		});
	}
}
const buttons = [...root.querySelectorAll<HTMLButtonElement>(".term")];
const terms: Term[] = buttons.map((button) => JSON.parse(button.dataset.term!));
for (const [i, button] of buttons.entries()) {
	const term = terms[i];
	const item = document.createElement("button");
	item.textContent = termLabel(term, terms);
	item.onclick = () => openWord(term, item);
	allTerms.append(item);
	button.onclick = () => openWord(term, button);
}
el("terms").onclick = () => {
	allTerms.hidden = !allTerms.hidden;
	el("terms").setAttribute("aria-expanded", String(!allTerms.hidden));
};
function openWord(term: Term, button: HTMLElement) {
	stop();
	el("word-status").textContent = "";
	el("lemma").textContent = wordTitle(term);
	el("lemma").dataset.lemma = term.lemma;
	el("forms").textContent = term.partOfSpeech + " · " + term.forms;
	el("meaning").textContent = term.definition;
	const reference = el("word-reference") as HTMLAnchorElement;
	reference.hidden = !term.reference;
	reference.removeAttribute("href");
	reference.textContent = "";
	if (term.reference) {
		reference.href = term.reference.url;
		reference.textContent = `Wortquelle · ${term.reference.publisher} ↗`;
	}
	el("examples").replaceChildren(
		...term.examples.map((example) => {
			const li = document.createElement("li");
			li.textContent = example;
			return li;
		}),
	);
	const update = () => {
		const existing = words().find((w) => w.senseId === term.senseId);
		el("save").querySelector("span")!.textContent = existing
			? "Gespeichert"
			: "Speichern";
		el("save").setAttribute("aria-pressed", String(!!existing));
		el("save").onclick = () => {
			el("word-status").replaceChildren();
			if (existing) {
				remove(term.senseId);
				const undo = document.createElement("button");
				undo.textContent = "Rückgängig";
				undo.onclick = () => {
					keep(existing);
					undo.remove();
					update();
				};
				el("word-status").append(undo);
			} else
				keep({
					...term,
					path,
					level,
					title: headline.innerText,
					savedAt: Date.now(),
				});
			update();
		};
	};
	update();
	dialog.onclose = () => {
		stop();
		button.focus({ preventScroll: true });
	};
	dialog.showModal();
	if (matchMedia("(min-width: 760px)").matches) {
		const pos = button.getBoundingClientRect();
		const x = Math.min(
			innerWidth - dialog.offsetWidth - 18,
			Math.max(18, pos.left - 60),
		);
		const below = pos.bottom + 10;
		const y =
			below + dialog.offsetHeight < innerHeight - 16
				? below
				: Math.max(16, pos.top - dialog.offsetHeight - 10);
		dialog.style.setProperty("--left", x + "px");
		dialog.style.setProperty("--top", y + "px");
	}
}
el("share").onclick = async () => {
	const url = location.origin + path;
	try {
		if (navigator.share)
			await navigator.share({ title: headline.innerText, url });
		else {
			await navigator.clipboard.writeText(url);
			notify("Link kopiert.");
		}
	} catch (error) {
		if (!(error instanceof DOMException && error.name === "AbortError"))
			window.prompt("Link kopieren", url);
	}
};
if (el("end"))
	el("end").onclick = (e) => {
		e.preventDefault();
		stop();
		root.hidden = true;
		el("done").hidden = false;
		el("done").querySelector("h2")!.focus();
		if (root.dataset.current === "true")
			save("current", { ...read("current", {}), completed: true });
	};
if (document.referrer.startsWith(location.origin + "/kurzblatt/"))
	headline.focus({ preventScroll: true });
const blocked = () =>
	root.hidden ||
	document.querySelector("dialog[open]") ||
	window.getSelection()?.toString();
document.addEventListener("keydown", (e) => {
	if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.repeat || blocked())
		return;
	if (
		(e.target as Element).closest(
			"input,select,textarea,[contenteditable],[role=slider]",
		)
	)
		return;
	if (e.key === "ArrowRight") next.click();
	if (e.key === "ArrowLeft") prev?.click();
});
let touch: Touch | undefined;
root.addEventListener(
	"touchstart",
	(e) => {
		touch = e.touches.length === 1 ? e.touches[0] : undefined;
	},
	{ passive: true },
);
root.addEventListener("touchcancel", () => (touch = undefined));
root.addEventListener("touchend", (e) => {
	if (!touch || blocked()) return;
	const dx = e.changedTouches[0].clientX - touch.clientX;
	const dy = e.changedTouches[0].clientY - touch.clientY;
	touch = undefined;
	if (Math.abs(dx) >= Math.max(60, 2 * Math.abs(dy)))
		(dx < 0 ? next : prev)?.click();
});
