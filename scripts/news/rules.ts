import {
	type Article,
	type Level,
	type Source,
	slots,
} from "../../src/lib/content.ts";
export function berlinDate(now: Date) {
	return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(
		now,
	);
}

function day(date: string) {
	const ms = Date.parse(date);
	if (
		!/^\d{4}-\d\d-\d\d$/.test(date) ||
		!Number.isFinite(ms) ||
		new Date(ms).toISOString().slice(0, 10) !== date
	)
		throw new Error("Ungültiges Datum");
	return ms / 86400000;
}

interface Schedule {
	today: string;
	start?: string;
	target?: string;
	alternate?: boolean;
	reviewed?: boolean;
	critical?: boolean;
	manual?: boolean;
	rejected?: boolean;
	paused?: boolean;
	published?: boolean;
	open?: boolean;
}

export function plan(s: Schedule) {
	const now = day(s.today);
	if (s.target !== undefined && day(s.target) > now)
		throw new Error("Datum liegt in der Zukunft");
	if (s.paused || s.published || s.open) return "skip";
	const elapsed = s.start ? now - day(s.start) : 0;
	if (s.alternate && !s.target && elapsed % 2 !== 0) return "skip";
	if (
		elapsed < 14 ||
		s.target ||
		s.manual ||
		s.rejected ||
		!s.reviewed ||
		s.critical !== false
	)
		return "manual";
	return "automatic";
}

interface Rights {
	state: string;
	license: string;
	checkedAt: string;
	reviewBy: string;
	allowedHosts: string[];
	permissions: Record<string, boolean>;
}

export function allowed(
	source: Rights,
	url: string,
	endpoints: string[],
	today: string,
) {
	try {
		const u = new URL(url);
		const start = day(source.checkedAt),
			end = day(source.reviewBy);
		return (
			source.state === "approved" &&
			source.license.trim().length > 0 &&
			start <= day(today) &&
			day(today) <= end &&
			end - start <= 90 &&
			u.protocol === "https:" &&
			!u.username &&
			!u.password &&
			!u.port &&
			!u.hash &&
			source.allowedHosts.includes(u.hostname) &&
			endpoints.includes(u.href) &&
			url === u.href &&
			[
				"retrieval",
				"aiProcessing",
				"adaptation",
				"gitStorage",
				"webPublication",
			].every((key) => source.permissions[key] === true)
		);
	} catch {
		return false;
	}
}

// This records a scoped manual reuse assessment only. Pipeline approval still uses allowed().
export function manualReuse(
	source: Source,
	item: Article["sources"][number],
	today: string,
) {
	const scope = source.manualReuse;
	if (!scope || source.state !== "candidate") return false;
	const { retrieval, adaptation, webPublication } = source.permissions;
	return !!(
		retrieval &&
		adaptation &&
		webPublication &&
		source.sourceId === item.sourceId &&
		source.checkedAt <= today &&
		today <= source.reviewBy &&
		day(source.reviewBy) - day(source.checkedAt) <= 90 &&
		scope.url === item.url &&
		source.allowedHosts.includes(new URL(item.url).hostname) &&
		source.termsUrl === item.licenseUrl &&
		scope.credit === item.attribution &&
		item.attribution.includes(source.publisher) &&
		scope.changes === item.changes
	);
}
export function select<T extends { eventKey: string; category: string }>(
	stories: T[],
	published: string[],
) {
	const seen = new Set(published),
		topics = new Set<string>();
	const preferred: T[] = [],
		backup: T[] = [];
	for (const story of stories) {
		if (seen.has(story.eventKey)) continue;
		seen.add(story.eventKey);
		if (topics.has(story.category)) backup.push(story);
		else preferred.push(story);
		topics.add(story.category);
	}
	return [...preferred, ...backup];
}

// Charge the upper bound even when a provider returns invalid text.
export async function generate<T extends { level: Level }, R>(
	queue: T[],
	remaining: number | undefined,
	ceiling: number,
	request: (story: T, repair: boolean) => Promise<R>,
	valid: (response: R, story: T) => boolean,
) {
	const accepted: R[] = [];
	const budget =
		Number.isSafeInteger(remaining) && remaining !== undefined
			? Math.floor(remaining * 0.8)
			: 0;
	const available: Record<Level, number> = { ...slots };
	let calls = 0;
	for (const story of queue) {
		if (accepted.length === 5) break;
		if (!available[story.level]) continue;
		for (const repair of [false, true]) {
			if (
				!Number.isSafeInteger(ceiling) ||
				ceiling <= 0 ||
				(calls + 1) * ceiling > budget
			)
				return { accepted, calls };
			calls++;
			const response = await request(story, repair);
			if (valid(response, story)) {
				accepted.push(response);
				available[story.level]--;
				break;
			}
		}
	}
	return { accepted, calls };
}

interface Deployment {
	current: () => Promise<string>;
	live: () => Promise<string>;
	publish: (revision: string) => Promise<void>;
	healthy: () => Promise<boolean>;
}
export async function deploy(revision: string, ops: Deployment) {
	const previous = await ops.live();
	if (revision === previous || revision !== (await ops.current())) return;
	await ops.publish(revision);
	try {
		if (!(await ops.healthy()))
			throw new Error("Prüfung der Veröffentlichung fehlgeschlagen");
	} catch (error) {
		await ops.publish(previous);
		throw error;
	}
}
