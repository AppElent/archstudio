import { api } from "@convex/_generated/api";
import schema from "@convex/schema";
import { ChatClient, fetchServerSentEvents } from "@tanstack/ai-react";
import { convexTest } from "convex-test";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { serializeRoadmap } from "@/lib/roadmapIO";
import { handleChat } from "../chat.server";
import type { DocRef } from "../tools";

const modules = import.meta.glob("../../../../convex/**/*.ts");
const create = vi.hoisted(() => vi.fn());
const session = () =>
	convexTest(schema, modules).withIdentity({ subject: "example" });
let user: ReturnType<typeof session>;

// Keep the real v1 adapter, server loop, document tools and SSE client.
// Only the two external services are replaced with local fixtures.
vi.mock("@tanstack/ai-anthropic", async (original) => {
	const ai = await original<typeof import("@tanstack/ai-anthropic")>();
	return {
		...ai,
		createAnthropicChat: (model: (typeof ai.ANTHROPIC_MODELS)[number]) =>
			ai.createAnthropicChatWithClient(model, {
				beta: { messages: { create } },
			}),
	};
});
vi.mock("convex/browser", () => ({
	ConvexHttpClient: class {
		query = user.query;
		mutation = user.mutation;
		setAuth = vi.fn();
	},
}));

afterEach(() => {
	vi.unstubAllEnvs();
	vi.resetAllMocks();
});

async function* reply(document?: string) {
	yield {
		type: "message_start",
		message: {
			id: document ? "edit" : "reply",
			role: "assistant",
			usage: { input_tokens: 1, output_tokens: 0 },
		},
	};
	yield {
		type: "content_block_start",
		index: 0,
		content_block: document
			? { type: "tool_use", id: "write", name: "write_document", input: {} }
			: { type: "text", text: "" },
	};
	yield {
		type: "content_block_delta",
		index: 0,
		delta: document
			? { type: "input_json_delta", partial_json: JSON.stringify({ document }) }
			: { type: "text_delta", text: "Done." },
	};
	yield { type: "content_block_stop", index: 0 };
	yield {
		type: "message_delta",
		delta: { stop_reason: document ? "tool_use" : "end_turn" },
		usage: { output_tokens: 1 },
	};
	yield { type: "message_stop" };
}

beforeEach(() => {
	vi.stubEnv("ANTHROPIC_API_KEY", "unused-by-fixture");
	vi.stubEnv("ANTHROPIC_MODEL", undefined);
	user = session();
});

async function edit(docRef: DocRef, document: unknown, expectedSuccess = true) {
	create
		.mockResolvedValueOnce(reply(JSON.stringify(document)))
		.mockResolvedValueOnce(reply());
	const client = new ChatClient({
		threadId: `${docRef.kind}:${docRef.id}`,
		connection: fetchServerSentEvents("https://example.invalid/api/chat", {
			headers: { Authorization: "Bearer fixture" },
			body: { docRef },
			fetchClient: (url, init) => handleChat(new Request(url, init)),
		}),
	});
	await client.sendMessage("Add a review step");
	expect(create).toHaveBeenCalledTimes(2);
	expect(
		client.getMessages().flatMap((message) => message.parts),
	).toContainEqual(
		expect.objectContaining({
			type: "tool-call",
			name: "write_document",
			state: "complete",
			output: expect.objectContaining({ ok: expectedSuccess }),
		}),
	);
}

test("a streamed roadmap edit saves a restorable checkpoint", async () => {
	const roadmapId = await user.mutation(api.roadmaps.create, {
		name: "Launch",
		startDate: Date.UTC(2026, 0, 1),
		endDate: Date.UTC(2026, 3, 1),
	});
	const read = async () =>
		serializeRoadmap(await user.query(api.roadmaps.getBundle, { roadmapId }));
	const before = await read();
	const milestone = { name: "Review", date: "2026-03-10" };
	await edit(
		{ kind: "roadmap", id: roadmapId },
		{ ...before, milestones: [milestone] },
	);
	expect((await read()).milestones).toMatchObject([milestone]);
	const versions = await user.query(api.roadmapVersions.list, { roadmapId });
	expect(versions).toMatchObject([{ kind: "auto" }]);
	await user.mutation(api.roadmapVersions.restore, {
		versionId: versions[0]._id,
	});
	expect(await read()).toEqual(before);
});

test("a streamed diagram edit saves a restorable checkpoint", async () => {
	const before = {
		title: "Launch",
		type: "mermaid" as const,
		source: "flowchart LR\nDraft --> Launch",
	};
	const diagramId = await user.mutation(api.diagrams.create, before);
	const after = {
		...before,
		source: "flowchart LR\nDraft --> Review --> Launch",
	};
	await edit({ kind: "diagram", id: diagramId }, after);
	expect(await user.query(api.diagrams.get, { diagramId })).toMatchObject(
		after,
	);
	const versions = await user.query(api.diagramVersions.list, { diagramId });
	expect(versions).toMatchObject([{ kind: "auto" }]);
	await user.mutation(api.diagramVersions.restore, {
		versionId: versions[0]._id,
	});
	expect(await user.query(api.diagrams.get, { diagramId })).toMatchObject(
		before,
	);
});

test("a rejected edit returns a completed tool call without a checkpoint", async () => {
	const diagramId = await user.mutation(api.diagrams.create, {
		title: "Launch",
		type: "mermaid",
		source: "flowchart LR\nDraft --> Launch",
	});
	await edit({ kind: "diagram", id: diagramId }, { title: "" }, false);
	expect(await user.query(api.diagramVersions.list, { diagramId })).toEqual([]);
	expect(await user.query(api.diagrams.get, { diagramId })).toMatchObject({
		title: "Launch",
		source: "flowchart LR\nDraft --> Launch",
	});
});
