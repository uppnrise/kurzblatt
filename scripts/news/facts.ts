import { coverageIssues } from "../../src/lib/coverage.ts";
import { figures } from "./model.ts";

// Gate for the fact stage of a generator: facts must quote the notice, keep
// every anchor the notice carries and add no figure. It runs offline, so a
// failed fact list is repaired before any draft costs a call.
export const modalities = [
	"confirmed",
	"planned",
	"estimated",
	"restriction",
	"exception",
	"unchanged",
	"caveat",
] as const;
export type ExtractedFact = {
	id: string;
	statement: string;
	span: string;
	modality: string;
};

const squash = (text: string) =>
	text.normalize("NFC").replace(/\s+/gu, " ").trim().toLowerCase();

export function factGate(notice: string, facts: ExtractedFact[]) {
	const issues: string[] = [];
	const source = squash(notice);
	for (const f of facts) {
		if (!source.includes(squash(f.span)))
			issues.push(`${f.id} · Beleg fehlt: „${f.span}“ steht nicht im Dokument`);
		if (!(modalities as readonly string[]).includes(f.modality))
			issues.push(`${f.id} · Modalität unbekannt: ${f.modality}`);
	}
	const kept = facts.map((f) => f.statement).join("\n");
	issues.push(
		...coverageIssues(kept, {
			facts: [{ id: "n", statement: notice }],
			factIds: ["n"],
		} as unknown as Parameters<typeof coverageIssues>[1]),
	);
	const known = new Set(figures(notice));
	for (const value of new Set(figures(kept)))
		if (!known.has(value)) issues.push(`Zahl erfunden · ${value}`);
	return issues;
}
