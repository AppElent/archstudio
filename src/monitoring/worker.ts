import * as Sentry from "@sentry/cloudflare";
import { options, productionHost } from "./config";

type Handler = (request: Request) => Response | Promise<Response>;
export function monitorWorker(handle: Handler, dsn: string | undefined) {
	const instrumented = Sentry.withSentry(
		() => ({ ...options("web-server"), dsn }),
		{
			async fetch(request: Request, _env: unknown, _ctx: unknown) {
				const response = await handle(request);
				if (response.status >= 500)
					Sentry.captureMessage("Worker returned HTTP 5xx", "error");
				return response;
			},
		},
	);
	return {
		fetch(request: Request, env: unknown, ctx: unknown) {
			if (!dsn || !productionHost(request.url)) return handle(request);
			return instrumented.fetch(request, env, ctx);
		},
	};
}
