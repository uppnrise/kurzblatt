export function handles(request, scope) {
	return request.method === "GET" && request.url.startsWith(scope);
}

export function start({ date, version, files }) {
	const scope = self.registration.scope;
	const prefix = "kurzblatt:edition:";
	const name = prefix + version;
	const paths = Object.keys(files);
	const status = async () => {
		const cache = await caches.open(name);
		const keys = new Set((await cache.keys()).map((key) => key.url));
		return paths.every((path) => keys.has(new URL(path, scope).href));
	};

	// The browser keeps the old worker active until installation succeeds and
	// all old windows close. Never skip waiting or write into another edition.
	async function prepare() {
		const cache = await caches.open(name);
		const requests = paths.map(
			(path) =>
				new Request(new URL(path, scope), {
					cache: "no-store",
					redirect: "error",
					integrity: files[path],
					mode: "same-origin",
				}),
		);
		if (!requests.every((request) => handles(request, scope)))
			throw new Error("Ungültiger Pfad");
		await cache.addAll(requests);
		if (!(await status())) throw new Error("Ausgabe unvollständig");
	}
	async function install() {
		// Do not remove an existing edition if only the worker code changed.
		const existing = await caches.has(name);
		try {
			await prepare();
		} catch (error) {
			if (!existing) await caches.delete(name);
			throw error;
		}
	}
	self.addEventListener("install", (event) => event.waitUntil(install()));
	self.addEventListener("activate", (event) =>
		event.waitUntil(
			(async () => {
				for (const key of await caches.keys()) {
					if (key.startsWith(prefix) && key !== name) await caches.delete(key);
				}
				await self.clients.claim();
			})(),
		),
	);
	let repair;
	self.addEventListener("message", (event) => {
		if (event.data !== "kurzblatt:status") return;
		event.waitUntil(
			(async () => {
				try {
					if (!(await status())) {
						repair ??= prepare().finally(() => {
							repair = undefined;
						});
						await repair;
					}
					event.source.postMessage({ type: "kurzblatt:status", date });
				} catch {
					event.source.postMessage({ type: "kurzblatt:status", error: true });
				}
			})(),
		);
	});
	self.addEventListener("fetch", (event) => {
		const request = event.request;
		if (!handles(request, scope)) return;
		const path = new URL(request.url).pathname;
		if (request.mode === "navigate") {
			event.respondWith(
				(async () => {
					try {
						return await fetch(request, { signal: AbortSignal.timeout(3500) });
					} catch {
						const cache = await caches.open(name);
						const page = await cache.match(path);
						if (!page)
							return (
								(await cache.match(new URL("offline.html", scope))) ??
								Response.error()
							);
						// A timeout can occur while navigator.onLine still reports connectivity.
						const headers = new Headers(page.headers);
						headers.set("Server-Timing", "kurzblatt-offline");
						return new Response(page.body, { headers });
					}
				})(),
			);
		} else if (files[path]) {
			event.respondWith(
				caches
					.match(path, { cacheName: name })
					.then((hit) => hit ?? fetch(request))
					.catch(() => fetch(request)),
			);
		}
	});
}
