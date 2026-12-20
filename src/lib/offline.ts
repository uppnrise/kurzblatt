const status = document.querySelector<HTMLElement>("[data-offline]");
const install = document.querySelector<HTMLButtonElement>("[data-install]");
const unavailable = "Offline-Speichern ist nicht möglich.";
function show(text: string) {
	if (status) status.textContent = text;
}

if (install) {
	window.addEventListener("beforeinstallprompt", (event) => {
		event.preventDefault();
		install.hidden = false;
		install.onclick = () => {
			install.hidden = true;
			void (event as Event & { prompt(): Promise<unknown> }).prompt();
		};
	});
	window.addEventListener("appinstalled", () => {
		install.hidden = true;
	});
}

async function register() {
	const scope = "/kurzblatt/";
	const registration = await navigator.serviceWorker.register(`${scope}sw.js`, {
		scope,
		type: "module",
		updateViaCache: "none",
	});
	const [navigation] = performance.getEntriesByType(
		"navigation",
	) as PerformanceNavigationTiming[];
	const localPage = navigation?.serverTiming?.some(
		(entry) => entry.name === "kurzblatt-offline",
	);
	const check = () => registration.active?.postMessage("kurzblatt:status");
	const watch = () => {
		const worker = registration.installing;
		worker?.addEventListener("statechange", () => {
			if (worker.state === "redundant" && !registration.active)
				show(unavailable);
			if (worker.state === "installed" && registration.active)
				show(
					"Neue Ausgabe bereit. Schließe alle kurzblatt-Fenster zum Aktualisieren.",
				);
		});
	};
	navigator.serviceWorker.addEventListener("message", (event) => {
		if (
			event.source !== registration.active ||
			event.data?.type !== "kurzblatt:status"
		)
			return;
		if (event.data.error) return show(unavailable);
		const date = event.data.date.split("-").reverse().join(".");
		if (!navigator.onLine || (localPage && !registration.waiting))
			show(`Offline · Ausgabe vom ${date}`);
		else if (registration.waiting)
			show(
				"Neue Ausgabe bereit. Schließe alle kurzblatt-Fenster zum Aktualisieren.",
			);
		else show(`Offline verfügbar · ${date}`);
	});
	registration.addEventListener("updatefound", watch);
	watch();
	navigator.serviceWorker.addEventListener("controllerchange", check);
	window.addEventListener("offline", check);
	window.addEventListener("online", () => {
		check();
		void registration.update().catch(check);
	});
	document.addEventListener("visibilitychange", () => {
		if (!document.hidden) check();
	});
	check();
}
if (import.meta.env.PROD && !document.querySelector("[data-empty-edition]")) {
	if ("serviceWorker" in navigator)
		void register().catch(() => show(unavailable));
	else show(unavailable);
}
