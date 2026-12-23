import handler from "@tanstack/react-start/server-entry";
import { monitorWorker } from "./monitoring/worker";

export default monitorWorker(
	(request) => handler.fetch(request),
	import.meta.env.VITE_SENTRY_DSN,
);
