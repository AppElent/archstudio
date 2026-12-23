// @vitest-environment jsdom
import { StreamHttpError } from "@tanstack/ai-react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const useChatMock = vi.fn();
const { getToken, connection } = vi.hoisted(() => ({
	getToken: vi.fn().mockResolvedValue("jwt"),
	connection: vi.fn((_url: string, _options: () => Promise<unknown>) => ({})),
}));
let aud: string | undefined;

vi.mock("@tanstack/ai-react", async (importOriginal) => ({
	...(await importOriginal<typeof import("@tanstack/ai-react")>()),
	useChat: (...args: unknown[]) => useChatMock(...args),
	fetchServerSentEvents: connection,
}));

vi.mock("@clerk/react", () => ({
	useAuth: () => ({ getToken, sessionClaims: { aud } }),
}));

import { ChatPanel } from "@/components/ai/ChatPanel";

const baseChat = {
	messages: [],
	sendMessage: vi.fn(),
	isLoading: false,
	error: undefined,
	stop: vi.fn(),
};

afterEach(() => {
	cleanup();
	aud = undefined;
	getToken.mockClear();
	connection.mockClear();
});

describe("ChatPanel", () => {
	it.each(["convex", undefined])(
		"chooses the matching chat token for audience %s",
		async (audience) => {
			aud = audience;
			useChatMock.mockReturnValue(baseChat);
			render(<ChatPanel docRef={{ kind: "roadmap", id: "rm1" }} />);
			const [, options] = vi.mocked(connection).mock.calls[0];
			expect(await options()).toMatchObject({
				headers: { Authorization: "Bearer jwt" },
			});
			if (audience) expect(getToken).toHaveBeenCalledWith();
			else expect(getToken).toHaveBeenCalledWith({ template: "convex" });
			getToken.mockResolvedValueOnce(null);
			await expect(options()).rejects.toThrow("Sign in again");
		},
	);

	it("renders text parts and tool chips", () => {
		useChatMock.mockReturnValue({
			...baseChat,
			messages: [
				{
					id: "m1",
					role: "user",
					parts: [{ type: "text", content: "Add an item" }],
				},
				{
					id: "m2",
					role: "assistant",
					parts: [
						{
							type: "tool-call",
							id: "t1",
							name: "write_document",
							arguments: "{}",
							output: { ok: true },
							state: "complete",
						},
						{ type: "text", content: "Done — added it." },
					],
				},
			],
		});
		render(<ChatPanel docRef={{ kind: "roadmap", id: "rm1" }} />);
		expect(screen.getByText("Add an item")).toBeDefined();
		expect(screen.getByText("Done — added it.")).toBeDefined();
		expect(screen.getByText(/Updated document/)).toBeDefined();
	});

	it.each([
		{ state: "error", output: undefined },
		{ state: "complete", output: { ok: false, error: "Invalid JSON" } },
		{ state: "complete", output: undefined },
	])(
		"does not claim a checkpoint for a failed or unconfirmed write ($state)",
		({ state, output }) => {
			useChatMock.mockReturnValue({
				...baseChat,
				messages: [
					{
						id: "m1",
						role: "assistant",
						parts: [
							{
								type: "tool-call",
								id: "t1",
								name: "write_document",
								arguments: "{}",
								state,
								output,
							},
						],
					},
				],
			});
			render(<ChatPanel docRef={{ kind: "roadmap", id: "rm1" }} />);
			expect(screen.getByText(/Failed to update document/)).toBeDefined();
			expect(screen.queryByText(/checkpoint saved/)).toBeNull();
		},
	);

	it("disables input and shows Stop while streaming", () => {
		useChatMock.mockReturnValue({ ...baseChat, isLoading: true });
		render(<ChatPanel docRef={{ kind: "diagram", id: "dg1" }} />);
		expect(
			(screen.getByPlaceholderText(/ask/i) as HTMLTextAreaElement).disabled,
		).toBe(true);
		expect(screen.getByRole("button", { name: /stop/i })).toBeDefined();
	});

	it("scopes chat by document and explains the UTC limit", () => {
		useChatMock.mockReturnValue({
			...baseChat,
			error: new StreamHttpError("HTTP error", 429, null),
		});
		render(<ChatPanel docRef={{ kind: "diagram", id: "dg1" }} />);
		expect(useChatMock).toHaveBeenLastCalledWith(
			expect.objectContaining({ threadId: "diagram:dg1" }),
		);
		expect(screen.getByText(/Daily AI limit.*midnight UTC/)).toBeDefined();
	});

	it("offers a reset for long conversations", () => {
		const clear = vi.fn();
		useChatMock.mockReturnValue({
			...baseChat,
			clear,
			error: new StreamHttpError("HTTP error", 413, null),
		});
		render(<ChatPanel docRef={{ kind: "diagram", id: "dg1" }} />);
		fireEvent.click(screen.getByRole("button", { name: "Start new chat" }));
		expect(clear).toHaveBeenCalledOnce();
	});

	it("shows errors inline", () => {
		useChatMock.mockReturnValue({
			...baseChat,
			error: new Error("boom"),
		});
		render(<ChatPanel docRef={{ kind: "diagram", id: "dg1" }} />);
		expect(screen.getByText(/boom/)).toBeDefined();
	});

	it("renders a close button only when onClose is provided", () => {
		useChatMock.mockReturnValue({ ...baseChat });
		const onClose = vi.fn();
		const { unmount } = render(
			<ChatPanel docRef={{ kind: "roadmap", id: "rm1" }} onClose={onClose} />,
		);
		fireEvent.click(
			screen.getByRole("button", { name: /close ai assistant/i }),
		);
		expect(onClose).toHaveBeenCalledTimes(1);
		unmount();

		render(<ChatPanel docRef={{ kind: "roadmap", id: "rm1" }} />);
		expect(
			screen.queryByRole("button", { name: /close ai assistant/i }),
		).toBeNull();
	});
});
