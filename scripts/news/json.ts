// Deterministic repair of model JSON. It only fixes brackets: a closer that
// does not match the open bracket gets the missing closer first, and a cut
// after a complete value is closed. Text is never changed or moved, and any
// other fault returns null so the stage can be repaired by a model call.
export function mendJson(raw: string): unknown {
	const text = raw
		.trim()
		.replace(/^```(?:json)?\s*/u, "")
		.replace(/\s*```$/u, "");
	try {
		return JSON.parse(text);
	} catch {}
	const stack: string[] = [];
	let out = "";
	let inString = false;
	let escaped = false;
	for (const c of text) {
		if (inString) {
			out += c;
			if (escaped) escaped = false;
			else if (c === "\\") escaped = true;
			else if (c === '"') inString = false;
			continue;
		}
		if (c === '"') inString = true;
		if (c === "{") stack.push("}");
		else if (c === "[") stack.push("]");
		else if (c === "}" || c === "]") {
			while (stack.length && stack[stack.length - 1] !== c) out += stack.pop();
			if (!stack.length) return null;
			stack.pop();
		}
		out += c;
	}
	if (inString) return null;
	out = out.replace(/,\s*$/u, "");
	while (stack.length) out += stack.pop();
	try {
		return JSON.parse(out);
	} catch {
		return null;
	}
}
