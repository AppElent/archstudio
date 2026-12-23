import { api } from "@convex/_generated/api";
import {
	chat,
	chatParamsFromRequest,
	maxIterations,
	toServerSentEventsResponse,
} from "@tanstack/ai";
import { ANTHROPIC_MODELS, createAnthropicChat } from "@tanstack/ai-anthropic";
import { ConvexHttpClient } from "convex/browser";
import { z } from "zod";
import { createDocTools, docRefSchema, readDocument } from "@/lib/ai/tools";
import { buildSystemPrompt, MAX_DOC_CHARS } from "@/lib/aiDoc";
import { msToDateInput } from "@/lib/fields";

const jsonError = (status: number, message: string) =>
	new Response(JSON.stringify({ error: message }), {
		status,
		headers: { "Content-Type": "application/json" },
	});

// Only text is accepted from this editor. Rebuild the conversational turns so
// old tool payloads, client metadata and attachments never reach the provider.
// The fresh, owner-checked document below is authoritative for each turn.
const historyRow = z.discriminatedUnion("role", [
	z.object({ role: z.literal("user"), content: z.string() }),
	z.object({ role: z.literal("assistant"), content: z.string().optional() }),
	z.object({ role: z.literal("tool") }),
	z.object({ role: z.literal("reasoning") }),
]);

export async function handleChat(request: Request) {
	const authHeader = request.headers.get("authorization") ?? "";
	const token = authHeader.replace(/^Bearer\s+/i, "");
	if (!token) return jsonError(401, "Not authenticated");

	const apiKey = process.env.ANTHROPIC_API_KEY;
	if (!apiKey) {
		return jsonError(500, "ANTHROPIC_API_KEY is not configured");
	}

	const params = await chatParamsFromRequest(request).catch(() => null);
	if (!params) return jsonError(400, "Invalid chat request");
	const { threadId, runId, forwardedProps } = params;
	const history = z.array(historyRow).safeParse(params.messages);
	if (!history.success || history.data.at(-1)?.role !== "user") {
		return jsonError(400, "Expected a text message");
	}
	const messages = history.data.flatMap((row) =>
		(row.role === "user" || row.role === "assistant") && row.content?.trim()
			? [{ role: row.role, content: row.content }]
			: [],
	);
	const parsed = docRefSchema.safeParse(forwardedProps.docRef);
	if (
		!parsed.success ||
		threadId !== `${parsed.data.kind}:${parsed.data.id}` ||
		messages.at(-1)?.role !== "user"
	) {
		return jsonError(400, "Invalid chat document or messages");
	}
	const docRef = parsed.data;
	if (JSON.stringify(messages).length > MAX_DOC_CHARS) {
		return jsonError(
			413,
			"Chat history is too large. Start a new conversation.",
		);
	}

	const convex = new ConvexHttpClient(
		import.meta.env.VITE_CONVEX_URL as string,
	);
	convex.setAuth(token);

	// Upfront read: gates auth/ownership before spending model tokens
	// and embeds the current document in the system prompt.
	let docJson: string;
	try {
		docJson = await readDocument(convex, docRef);
	} catch (e) {
		const message = e instanceof Error ? e.message : "Failed to load";
		return /authenticat/i.test(message)
			? jsonError(401, "Not authenticated")
			: jsonError(404, "Document not available");
	}
	if (docJson.length > MAX_DOC_CHARS) {
		return jsonError(422, "This document is too large for AI editing");
	}

	const model = z
		.enum(ANTHROPIC_MODELS)
		.safeParse(process.env.ANTHROPIC_MODEL ?? "claude-sonnet-5-5");
	if (!model.success) return jsonError(500, "Unsupported AI model");
	try {
		if (!(await convex.mutation(api.users.reserveChat, {}))) {
			return jsonError(
				429,
				"Daily AI limit reached. Try again after midnight UTC.",
			);
		}
	} catch {
		return jsonError(503, "Unable to check AI usage. Try again later.");
	}
	const today = msToDateInput(Date.now());
	const stream = chat({
		adapter: createAnthropicChat(model.data, apiKey),
		threadId,
		runId,
		messages,
		tools: createDocTools(convex, docRef),
		systemPrompts: [buildSystemPrompt(docRef.kind, docJson, today)],
		agentLoopStrategy: maxIterations(8),
		modelOptions: { max_tokens: 8192 },
	});
	return toServerSentEventsResponse(stream);
}
