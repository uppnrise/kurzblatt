import { expect, test } from "vitest";
import { mendJson } from "../scripts/news/json.ts";

test("closes an array with the wrong bracket, the fault seen in six of 39 stage outputs", () => {
	const raw =
		'{"terms":[{"surface":"Zugang","definition":"Weg.","examples":["Eins.","Zwei."}]}';
	expect(mendJson(raw)).toEqual({
		terms: [
			{ surface: "Zugang", definition: "Weg.", examples: ["Eins.", "Zwei."] },
		],
	});
	expect(mendJson('{"titles":["A","B"}')).toEqual({ titles: ["A", "B"] });
});
test("strips a code fence and returns valid JSON unchanged", () => {
	expect(mendJson('```json\n{"a":[1,2]}\n```')).toEqual({ a: [1, 2] });
	expect(mendJson('{"a":"x]}"}')).toEqual({ a: "x]}" });
});
test("closes a cut that follows a complete value and refuses anything else", () => {
	expect(mendJson('{"facts":[{"id":"f1"},{"id":"f2"}')).toEqual({
		facts: [{ id: "f1" }, { id: "f2" }],
	});
	expect(mendJson('{"facts":[{"id":"f1"},{"id":"f')).toBeNull();
	expect(mendJson('{"a":')).toBeNull();
	expect(mendJson("kein json")).toBeNull();
	expect(mendJson("")).toBeNull();
});
test("does not move text or touch brackets inside strings", () => {
	expect(mendJson('{"a":["x]","y}"}')).toEqual({ a: ["x]", "y}"] });
});
test("keeps escaped quotes inside strings and drops a trailing comma at a cut", () => {
	expect(mendJson('{"a":["sagt \\"]\\" laut","b"}')).toEqual({
		a: ['sagt "]" laut', "b"],
	});
	expect(mendJson('{"a":[1,2,')).toEqual({ a: [1, 2] });
});
