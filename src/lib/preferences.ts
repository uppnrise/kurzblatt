import { preferredLevel } from "./reading";

const prefix = "kurzblatt:v1:";
const memory = new Map<string, unknown>();
let timeout = 0;
export function notify(message: string, undo?: () => void) {
	const box = document.getElementById("status")!;
	box.hidden = false;
	box.textContent = message;
	if (undo) {
		const button = document.createElement("button");
		button.innerText = "Rückgängig";
		button.onclick = () => {
			box.hidden = true;
			undo();
		};
		box.append(button);
	}
	clearTimeout(timeout);
	timeout = window.setTimeout(() => (box.hidden = true), 7000);
}
export function read<T>(key: string, fallback: T): T {
	if (memory.has(key)) return memory.get(key) as T;
	try {
		return JSON.parse(localStorage.getItem(prefix + key) ?? "null") ?? fallback;
	} catch {
		try {
			return (
				JSON.parse(sessionStorage.getItem(prefix + key) ?? "null") ?? fallback
			);
		} catch {
			return fallback;
		}
	}
}
export function save(key: string, value: unknown) {
	try {
		localStorage.setItem(prefix + key, JSON.stringify(value));
		memory.delete(key);
	} catch {
		memory.set(key, value);
		let message = "Änderungen bleiben nur auf dieser Seite erhalten.";
		try {
			sessionStorage.setItem(prefix + key, JSON.stringify(value));
			message = "Änderungen bleiben nur bis zum Schließen erhalten.";
		} catch {
			/* The in-memory copy is still readable. */
		}
		const status = document.querySelector('dialog[open] [role="status"]');
		if (status) status.textContent = message;
		else notify(message);
	}
}
const stored = read<Record<string, string>>("preferences", {});
const valid = (value: string, options: string[]) =>
	options.includes(value) ? value : options[0];
export const preferences = {
	theme: valid(stored.theme, ["system", "light", "dark"]),
	size: valid(stored.size, ["normal", "small", "large"]),
	speed: valid(stored.speed, ["1", "0.75", "1.25"]),
	level: preferredLevel(stored.level),
};
function refresh() {
	const html = document.documentElement;
	html.dataset.theme = preferences.theme;
	html.dataset.size = preferences.size;
	for (const button of document.querySelectorAll<HTMLButtonElement>(
		"[data-pref]",
	)) {
		const key = button.dataset.pref as "theme" | "size" | "speed";
		button.setAttribute(
			"aria-pressed",
			String(button.value === preferences[key]),
		);
		button.onclick = () => {
			preferences[key] = button.value;
			save("preferences", preferences);
			refresh();
			document.dispatchEvent(new Event("preferences"));
		};
	}
}
refresh();
document
	.querySelectorAll<HTMLButtonElement>("[data-open]")
	.forEach((button) => {
		button.onclick = () =>
			document
				.querySelector<HTMLDialogElement>("#" + button.dataset.open)
				?.showModal();
	});
document.querySelectorAll<HTMLDialogElement>("dialog").forEach((dialog) => {
	dialog.querySelectorAll<HTMLElement>("[data-close]").forEach((b) => {
		b.onclick = () => dialog.close();
	});
	dialog.onclick = (e) => {
		if (e.target !== dialog) return;
		const r = dialog.getBoundingClientRect();
		if (
			e.clientX < r.left ||
			e.clientX > r.right ||
			e.clientY < r.top ||
			e.clientY > r.bottom
		)
			dialog.close();
	};
});
