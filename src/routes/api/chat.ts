// Side-effect import: activates @tanstack/start-client-core's ambient
// `declare module "@tanstack/router-core"` augmentation that adds the
// `server` option to createFileRoute. Nothing else in this codebase uses a
// TanStack Start server route yet, so nothing else pulls this in.
import "@tanstack/react-start";
import { createFileRoute } from "@tanstack/react-router";
import { handleChat } from "@/lib/ai/chat.server";

export const Route = createFileRoute("/api/chat")({
	server: {
		handlers: {
			POST: ({ request }) => handleChat(request),
		},
	},
});
