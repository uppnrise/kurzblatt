import { expect, test } from "vitest";
import { workers } from "../scripts/news/model.ts";

const account = "a".repeat(32);
const model = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
function fake(output = 5) {
	const bodies: { max_tokens: number }[] = [];
	const send = (async (_url: string, init: RequestInit) => {
		bodies.push(JSON.parse(String(init.body)));
		return new Response(
			JSON.stringify({
				success: true,
				result: {
					response: "{}",
					usage: { prompt_tokens: 10, completion_tokens: output, neurons: 3 },
				},
			}),
			{ headers: { "content-type": "application/json" } },
		);
	}) as unknown as typeof fetch;
	return { send, bodies };
}

test("without limits a staged call may ask for 2048 output tokens", async () => {
	const f = fake();
	await workers(account, "t", model, f.send)("Hallo");
	expect(f.bodies[0].max_tokens).toBe(2048);
});
test("limits cap the output tokens and the prompt bytes", async () => {
	const f = fake();
	const ask = workers(account, "t", model, f.send, {
		bytes: 6500,
		tokens: 900,
	});
	await ask("Hallo");
	expect(f.bodies[0].max_tokens).toBe(900);
	await expect(ask("ä".repeat(3300))).rejects.toThrow("Eingabelimit");
	expect(f.bodies).toHaveLength(1);
});
test("a reply longer than the cap is refused", async () => {
	const f = fake(901);
	await expect(
		workers(account, "t", model, f.send, { bytes: 6500, tokens: 900 })("Hallo"),
	).rejects.toThrow("Verbrauch");
});
