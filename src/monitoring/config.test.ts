import type { Event } from "@sentry/react";
import { describe, expect, it, vi } from "vitest";
import { options, productionHost, sanitizeFeedback } from "./config";
import { monitorWorker } from "./worker";

const { dispatch, capture } = vi.hoisted(() => ({
	dispatch: vi.fn(),
	capture: vi.fn(),
}));
vi.mock("@sentry/cloudflare", () => ({
	withSentry: (
		_options: unknown,
		handler: { fetch: (request: Request) => Promise<Response> },
	) => ({
		fetch: (request: Request, env: unknown, ctx: unknown) => {
			dispatch(env, ctx);
			return handler.fetch(request);
		},
	}),
	captureMessage: capture,
}));

describe("production reporting", () => {
	it("selects only the two deployed HTTPS origins", () => {
		for (const host of [
			"localhost",
			"app.localhost",
			"[::1]",
			"127.1.1.2",
			"0.0.0.0",
			"archstudio-pr-7.appelent.workers.dev",
			"archstudio.appelent.nl.invalid",
			"archstudio-dev.appelent.workers.dev",
		]) {
			expect(productionHost(`https://${host}/archstudio.appelent.nl`)).toBe(
				false,
			);
		}
		expect(
			productionHost("https://archstudio.appelent.nl/?return=localhost"),
		).toBe(true);
		expect(productionHost("https://archstudio.appelent.workers.dev/")).toBe(
			true,
		);
	});
	it("bypasses instrumentation locally and preserves the deployed handler and 500 response", async () => {
		const response = new Response("error", { status: 500 });
		const handle = vi.fn(() => response);
		const remote = new Request("https://archstudio.appelent.nl/");
		const worker = monitorWorker(handle, "fixture");
		const env = {},
			ctx = {};
		expect(await worker.fetch(new Request("http://localhost/"), env, ctx)).toBe(
			response,
		);
		expect(await monitorWorker(handle, undefined).fetch(remote, env, ctx)).toBe(
			response,
		);
		expect(dispatch).not.toHaveBeenCalled();
		expect(await worker.fetch(remote, env, ctx)).toBe(response);
		expect(dispatch).toHaveBeenCalledWith(env, ctx);
		expect(handle).toHaveBeenCalledTimes(3);
		expect(capture).toHaveBeenCalledTimes(1);
	});
	it("keeps stack locations and an opaque ID but drops request data and custom text", () => {
		const event: Event = {
			message: "private",
			request: { url: "private", headers: { cookie: "private" } },
			breadcrumbs: [{ message: "private" }],
			user: { id: "user_42", email: "private" },
			extra: { text: "private" },
			contexts: { react: { componentStack: "private" } },
			tags: { session: "private" },
			exception: {
				values: [
					{
						value: "private",
						type: "TypeError",
						stacktrace: {
							frames: [
								{
									filename: "bundle.js?private",
									lineno: 5,
									vars: { text: "private" },
								},
							],
						},
					},
				],
			},
		};
		const clean = options("web").beforeSend(event);
		expect(JSON.stringify(clean)).not.toContain("private");
		expect(clean.exception?.values?.[0].stacktrace?.frames).toEqual([
			{ filename: "bundle.js", lineno: 5 },
		]);
		expect(clean.user).toEqual({ id: "user_42" });
		expect(clean.tags).toEqual({ app: "archstudio-web" });
		expect(options("web-server").initialScope.tags.app).toBe(
			"archstudio-web-server",
		);
	});
	it("never keeps private page paths in inline frames", () => {
		const event: Event = {
			exception: {
				values: [
					{
						stacktrace: {
							frames: [
								{
									filename:
										"https://archstudio.appelent.nl/share/diagram/private",
									abs_path: "/invite/private.js",
								},
								{
									filename:
										"https://archstudio.appelent.nl/share/private?query",
									abs_path:
										"https://archstudio.appelent.nl/assets/chunk-A.js?page=private",
								},
							],
						},
					},
				],
			},
		};
		const clean = options("web").beforeSend(event);
		expect(JSON.stringify(clean)).not.toContain("private");
		expect(clean.exception?.values?.[0].stacktrace?.frames?.[1].abs_path).toBe(
			"https://archstudio.appelent.nl/assets/chunk-A.js",
		);
	});
	it("retains workerd bundle paths for source maps without retaining page URLs", () => {
		const paths = [
			"/bundle/index.js",
			"/bundle/assets/x.js",
			"/share/x.js",
			"/invite/x.js",
		];
		const event: Event = {
			exception: {
				values: [
					{
						stacktrace: {
							frames: paths.map((path) => ({ filename: path, abs_path: path })),
						},
					},
				],
			},
		};
		const clean = options("web-server").beforeSend(event);
		const frames = clean.exception?.values?.[0].stacktrace?.frames;
		const expected = [
			"/bundle/index.js",
			"/bundle/assets/x.js",
			"[page]",
			"[page]",
		];
		expect(frames?.map((frame) => frame.filename)).toEqual(expected);
		expect(frames?.map((frame) => frame.abs_path)).toEqual(expected);
	});
	it("redacts feedback before delivery without processing other events twice", () => {
		const event: Event = {
			type: "feedback",
			contexts: {
				feedback: {
					message:
						"Broken token=private private@example.com https://example.com/private",
					name: "private",
					contact_email: "private",
					url: "private",
				},
			},
		};
		const feedback = sanitizeFeedback(event);
		expect(JSON.stringify(feedback)).not.toContain("private");
		expect(feedback.contexts?.feedback?.message).toContain("Broken");
		const other: Event = { message: "still original" };
		expect(sanitizeFeedback(other).message).toBe("still original");
	});
});
