import { z } from "zod";

export function dailyDate(args: string[]) {
	const flags = args.filter(
		(arg) => arg === "--daily" || arg.startsWith("--daily="),
	);
	if (flags.length > 1) throw Error("Nur eine Ausgabe wählen.");
	const flag = flags[0];
	if (!flag || flag === "--daily") return;
	const result = z.iso.date().safeParse(flag.slice("--daily=".length));
	if (!result.success) throw Error("Datum im Format JJJJ-MM-TT angeben.");
	return result.data;
}
