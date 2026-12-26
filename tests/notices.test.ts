import { expect, test } from "vitest";
import { parseNotices } from "../scripts/news/notices.ts";

const md = `## A2 Freibad schließt

Das Freibad schließt am 14. September 2026.

## B1 Kasse

Die Kasse ist nur samstags offen.
`;
test("a notices file gives one entry per heading, with level and running id", () => {
	expect(parseNotices(md)).toEqual([
		{
			id: "n1",
			level: "A2",
			heading: "A2 Freibad schließt",
			notice: "Das Freibad schließt am 14. September 2026.",
		},
		{
			id: "n2",
			level: "B1",
			heading: "B1 Kasse",
			notice: "Die Kasse ist nur samstags offen.",
		},
	]);
});
test("an unknown level or an empty notice is refused", () => {
	expect(() => parseNotices("## C1 Titel\n\nText.\n")).toThrow("Niveau");
	expect(() => parseNotices("## A2 Titel\n\n")).toThrow("Beleg");
	expect(() => parseNotices("kein Titel")).toThrow("Beleg");
});
test("a notice of several paragraphs stays together", () => {
	const two = "## B2 Lang\n\nErster Absatz.\n\nZweiter Absatz.\n";
	expect(parseNotices(two)[0].notice).toBe("Erster Absatz.\n\nZweiter Absatz.");
});
