import * as Sentry from "@sentry/react";
import { options, productionHost, sanitizeFeedback } from "./monitoring/config";

if (
	!import.meta.env.DEV &&
	import.meta.env.VITE_SENTRY_DSN &&
	productionHost(window.location.href)
) {
	Sentry.init({
		...options("web"),
		integrations: (defaults) => [
			...defaults.filter(
				(integration) => integration.name !== "BrowserSession",
			),
			Sentry.feedbackIntegration({
				autoInject: false,
				showName: false,
				showEmail: false,
				enableScreenshot: false,
				formTitle: "Report a problem",
				submitButtonLabel: "Send report",
				messagePlaceholder:
					"What happened? Leave out personal information and passwords.",
			}),
		],
	});
	Sentry.addEventProcessor(sanitizeFeedback);
}
