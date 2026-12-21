import sax from "sax";
// This is deliberately limited to the Destatis channel and three plain fields.
export function readChannel(xml) {
	if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw Error("XML-Deklaration");
	const parser = sax.parser(true, { strictEntities: true });
	const path = [];
	const items = [];
	let item,
		channel = "",
		roots = 0;
	parser.onopentag = ({ name }) => {
		if (!path.length) roots++;
		path.push(name);
		if (path.length > 12) throw Error("XML-Tiefe");
		if (path.join("/") === "rss/channel/item")
			item = { title: "", link: "", pubDate: "" };
	};
	parser.ontext = parser.oncdata = (value) => {
		if (path.join("/") === "rss/channel/title") channel += value;
		const key = path[3];
		if (item && path.length === 4 && Object.hasOwn(item, key))
			item[key] += value;
	};
	parser.onclosetag = () => {
		if (path.join("/") === "rss/channel/item") {
			items.push(item);
			item = undefined;
			if (items.length > 100) throw Error("Zu viele Meldungen");
		}
		path.pop();
	};
	parser.write(xml).close();
	if (
		roots !== 1 ||
		channel.trim() !== "Statistisches Bundesamt" ||
		path.length
	)
		throw Error("RSS fehlt");
	return items;
}
