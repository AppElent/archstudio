import type { Event } from "@sentry/react";

const app = "archstudio";

// Only the two exact production hosts may report. Local builds, other
// Workers, previews and request URLs with lookalike names stay silent.
export function productionHost(url: string) {
	const { origin } = new URL(url);
	return (
		origin === "https://archstudio.appelent.nl" ||
		origin === "https://archstudio.appelent.workers.dev"
	);
}

function cleanText(text: string) {
	return text
		.replace(/https?:\/\/\S+/gi, "[link]")
		.replace(/\b[\w.%+-]+@[\w.-]+\.[a-z]{2,}\b/gi, "[email]")
		.replace(
			/\b(?:bearer|password|token|key|secret|authorization)\b[\s:=]+\S+/gi,
			"[filtered]",
		)
		.replace(/[\w.+/-]{28,}/g, "[filtered]");
}

// Inline frames may name the page, including its private share or invite
// path. Keep only built chunks and entry files, even for JS-looking tokens.
function scriptPath(value: string) {
	const file = value.split(/[?#]/)[0];
	return /^(?:https:\/\/[a-z\d.-]+\/assets\/|\/?(?:bundle\/)?(?:assets\/)?|\.\/)[\w.-]+\.[cm]?js$/i.test(
		file,
	)
		? file
		: "[page]";
}

// Keep source locations and debug IDs for symbolication, never arbitrary
// exception messages (which can include document text) or request contents.
export function sanitize<T extends Event>(event: T): T {
	delete event.request;
	delete event.extra;
	delete event.breadcrumbs;
	delete event.transaction;
	delete event.transaction_info;
	delete event.spans;
	delete event.fingerprint;
	if (event.user?.id) event.user = { id: event.user.id };
	else delete event.user;
	const feedback = event.contexts?.feedback;
	event.contexts =
		event.type === "feedback" && feedback
			? {
					feedback: {
						message: cleanText(String(feedback.message ?? "")),
						source: "widget",
					},
				}
			: {};
	if (event.message)
		event.message =
			event.message === "Worker returned HTTP 5xx"
				? event.message
				: "Application error";
	for (const error of event.exception?.values ?? []) {
		error.value = "Application error";
		if (
			!/^(?:Type|Range|Syntax|Reference|URI|Eval)?Error$/.test(error.type ?? "")
		)
			error.type = "Error";
		delete error.mechanism;
		for (const frame of error.stacktrace?.frames ?? []) {
			delete frame.vars;
			delete frame.context_line;
			delete frame.pre_context;
			delete frame.post_context;
			if (frame.filename) frame.filename = scriptPath(frame.filename);
			if (frame.abs_path) frame.abs_path = scriptPath(frame.abs_path);
		}
	}
	return event;
}

export function sanitizeFeedback<T extends Event>(event: T): T {
	return event.type === "feedback"
		? sanitize({ ...event, tags: { app: `${app}-web` } })
		: event;
}

export function options(surface: "web" | "web-server") {
	const tags = { app: `${app}-${surface}` };
	return {
		environment: "production",
		dsn: import.meta.env.VITE_SENTRY_DSN,
		release: import.meta.env.VITE_SENTRY_RELEASE,
		dataCollection: {
			userInfo: false,
			cookies: false,
			httpHeaders: false,
			httpBodies: [],
			urlQueryParams: false,
			stackFrameVariables: false,
			databaseQueryData: false,
			queues: false,
			graphQL: { document: false, variables: false },
			genAI: { inputs: false, outputs: false },
			mcp: { inputs: false, outputs: false },
		},
		initialScope: { tags },
		tracesSampleRate: 0,
		tracePropagationTargets: [],
		maxBreadcrumbs: 0,
		beforeSend: <T extends Event>(event: T) => sanitize({ ...event, tags }),
	};
}
