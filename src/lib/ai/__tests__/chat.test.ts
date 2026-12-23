import { ChatClient, fetchServerSentEvents } from "@tanstack/ai-react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { handleChat } from "../chat.server";

const { reserve, read, model, chat } = vi.hoisted(() => ({
	reserve: vi.fn(),
	read: vi.fn(),
	model: vi.fn(),
	chat: vi.fn(),
}));

vi.mock("convex/browser", () => ({
	ConvexHttpClient: class {
		setAuth = vi.fn();
		mutation = reserve;
		query = read;
	},
}));
vi.mock("@tanstack/ai-anthropic", async (original) => ({
	...(await original<typeof import("@tanstack/ai-anthropic")>()),
	createAnthropicChat: model,
}));
vi.mock("@tanstack/ai", async (original) => ({
	...(await original<typeof import("@tanstack/ai")>()),
	chat,
}));

beforeEach(() => {
	vi.stubEnv("ANTHROPIC_API_KEY", "unused-by-mock");
	vi.stubEnv("ANTHROPIC_MODEL", undefined);
	read.mockResolvedValue({
		title: "Test",
		type: "mermaid",
		source: "graph TD\nA-->B",
	});
	reserve.mockResolvedValue(true);
});

afterEach(() => {
	vi.unstubAllEnvs();
	vi.resetAllMocks();
});

const docRef = { kind: "diagram", id: "doc" };
const endpoint = "https://example.invalid/api/chat";
const headers = { Authorization: "Bearer mock" };

function request(
	messages: unknown[] = [{ role: "user", id: "m", content: "Rename" }],
) {
	return new Request(endpoint, {
		method: "POST",
		headers,
		body: JSON.stringify({
			threadId: "diagram:doc",
			runId: "run",
			messages,
			forwardedProps: { docRef },
			context: [],
			tools: [],
		}),
	});
}

test("ownership is checked before consuming a request", async () => {
	read.mockRejectedValue(new Error("Access denied"));
	expect((await handleChat(request())).status).toBe(404);
	expect(reserve).not.toHaveBeenCalled();
	expect(model).not.toHaveBeenCalled();
});

test("refuses requests without model access if the cap or quota service blocks them", async () => {
	reserve
		.mockResolvedValueOnce(false)
		.mockRejectedValueOnce(new Error("offline"));
	expect((await handleChat(request())).status).toBe(429);
	expect((await handleChat(request())).status).toBe(503);
	expect(model).not.toHaveBeenCalled();
	expect(chat).not.toHaveBeenCalled();
});

test("the v1 client sends the pinned document and receives the server stream", async () => {
	chat.mockImplementation(async function* ({ threadId, runId }) {
		yield { type: "RUN_STARTED", threadId, runId };
		yield { type: "TEXT_MESSAGE_START", messageId: "reply", role: "assistant" };
		yield { type: "TEXT_MESSAGE_CONTENT", messageId: "reply", delta: "Done" };
		yield { type: "TEXT_MESSAGE_END", messageId: "reply" };
		yield { type: "RUN_FINISHED", threadId, runId };
	});
	const client = new ChatClient({
		threadId: "diagram:doc",
		connection: fetchServerSentEvents(endpoint, {
			headers,
			body: { docRef },
			fetchClient: (url, init) => handleChat(new Request(url, init)),
		}),
	});
	await client.sendMessage("Rename");
	expect(reserve).toHaveBeenCalledTimes(1);
	expect(model.mock.calls[0][0]).toBe("claude-sonnet-5-5");
	expect(chat).toHaveBeenCalledWith(
		expect.objectContaining({
			threadId: "diagram:doc",
			messages: [expect.objectContaining({ role: "user", content: "Rename" })],
		}),
	);
	expect(client.getMessages().at(-1)?.parts).toContainEqual(
		expect.objectContaining({ type: "text", content: "Done" }),
	);
});

test("rejects attachments, oversized history, documents and unsupported models before reserving", async () => {
	const message = { role: "user", id: "m" };
	const attachment = {
		type: "document",
		source: { type: "url", url: "https://example.invalid/file" },
	};
	expect(
		(await handleChat(request([{ ...message, content: [attachment] }]))).status,
	).toBe(400);
	expect(
		(await handleChat(request([{ ...message, content: "a".repeat(100_001) }])))
			.status,
	).toBe(413);
	read.mockResolvedValueOnce({
		title: "Test",
		type: "mermaid",
		source: "a".repeat(100_001),
	});
	expect((await handleChat(request())).status).toBe(422);
	vi.stubEnv("ANTHROPIC_MODEL", "unsupported");
	expect((await handleChat(request())).status).toBe(500);
	expect(reserve).not.toHaveBeenCalled();
	expect(model).not.toHaveBeenCalled();
});

test("discards previous tool results and honors supported model overrides", async () => {
	vi.stubEnv("ANTHROPIC_MODEL", "claude-sonnet-4-6");
	chat.mockReturnValue(
		(async function* () {
			yield { type: "RUN_FINISHED", threadId: "diagram:doc", runId: "run" };
		})(),
	);
	const response = await handleChat(
		request([
			{ role: "user", id: "m1", content: "Draft" },
			{
				role: "tool",
				id: "r1",
				toolCallId: "tool1",
				content: "a".repeat(110_000),
			},
			{ role: "assistant", id: "a1", content: "Ready" },
			{ role: "user", id: "m2", content: "Rename" },
		]),
	);
	expect(response.status).toBe(200);
	await response.text();
	expect(model.mock.calls[0][0]).toBe("claude-sonnet-4-6");
	expect(chat.mock.calls[0][0].messages).toEqual([
		{ role: "user", content: "Draft" },
		{ role: "assistant", content: "Ready" },
		{ role: "user", content: "Rename" },
	]);
});
