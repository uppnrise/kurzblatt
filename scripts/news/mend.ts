// Deterministic repair of the two format faults that cost a model call in
// the V11 run (a comma at the start of an example, no closing punctuation).
// It changes punctuation only and reports each change; wording is never
// touched, so a repaired entry still goes through the normal checks.
export function mendEntry(entry: { definition: string; examples: string[] }) {
	const changes: string[] = [];
	const fix = (text: string, label: string, lead: boolean) => {
		let out = text.trim();
		if (lead && out.startsWith(",")) {
			out = out.replace(/^[,\s]+/u, "");
			out = out.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
			changes.push(`${label} · Komma am Satzanfang entfernt.`);
		}
		if (out && !/[.!?]["“”»)]?$/u.test(out)) {
			out += ".";
			changes.push(`${label} · Punkt ergänzt.`);
		}
		return out;
	};
	const definition = fix(entry.definition, "Erklärung", false);
	const examples = entry.examples.map((e, i) =>
		fix(e, `Beispiel ${i + 1}`, true),
	);
	return { definition, examples, changes };
}
