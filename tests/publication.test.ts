import { expect, it } from "vitest";
import { publication } from "../src/lib/publication.ts";
it("separates fictional exercises from real drafts", () => {
	expect(publication(true, {}).description).toContain("erfundene");
	expect(publication(false, {}).description).not.toContain("erfundene");
	expect(publication(false, {}).operator).toContain("Vorschau");
});
it("requires reviewed operator, contact and privacy details on Pages", () => {
	const settings = {
		KURZBLATT_RELEASE: "1",
		SITE_OPERATOR: "Redaktion Beispiel",
		SITE_CONTACT: "kontakt@example.org",
		SITE_PRIVACY: "Hinweise zum Hosting",
	};
	expect(publication(false, settings).contact).toBe(settings.SITE_CONTACT);
	expect(() => publication(true, settings)).toThrow();
	for (const key of ["SITE_OPERATOR", "SITE_CONTACT", "SITE_PRIVACY"])
		expect(() => publication(false, { ...settings, [key]: " " })).toThrow();
});
