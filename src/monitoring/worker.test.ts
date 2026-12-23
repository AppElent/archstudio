// @vitest-environment node
import { expect, it } from "vitest";
import { monitorWorker } from "./worker";

it("reports each failed SSR request in the same isolate", async () => {
	const events: string[] = [];
	const worker = monitorWorker(
		() => new Response(null, { status: 503 }),
		"https://fixture@collector.invalid/1",
		() => ({
			async send(envelope) {
				for (const [header, body] of envelope[1]) {
					if (header.type === "event") events.push(JSON.stringify(body));
				}
				return { statusCode: 200 };
			},
			async flush() {
				return true;
			},
		}),
	);
	async function request(path: string) {
		const pending: Promise<unknown>[] = [];
		const response = await worker.fetch(
			new Request(`https://archstudio.appelent.nl${path}`),
			{},
			{ waitUntil: (work: Promise<unknown>) => pending.push(work) },
		);
		await Promise.all(pending);
		expect(response.status).toBe(503);
	}
	await request("/share/private");
	await request("/invite/private");
	expect(events).toHaveLength(2);
	expect(events.join("")).not.toContain("private");
});
