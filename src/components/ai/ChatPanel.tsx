import { useAuth } from "@clerk/react";
import {
	fetchServerSentEvents,
	StreamHttpError,
	useChat,
} from "@tanstack/ai-react";
import { BookOpen, PencilLine, Send, Sparkles, Square, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import type { DocRef } from "@/lib/ai/tools";
import { cn } from "@/lib/utils";

/**
 * Tool-call lifecycle states as streamed by @tanstack/ai-client. "complete"
 * (output available) is the terminal "done" state — NOT "input-complete",
 * which only means the tool's arguments finished streaming, before the
 * server actually executes it. Confirmed against
 * node_modules/@tanstack/ai/dist/esm/activities/chat/stream/message-updaters.js
 * (updateToolCallWithOutput sets state: "complete" once output arrives).
 */
function ToolChip({ name, state }: { name: string; state: string }) {
	const done = state === "complete";
	const failed = state === "error";
	const isWrite = name === "write_document";
	const label = isWrite
		? failed
			? "Failed to update document"
			: done
				? "Updated document (version checkpoint saved)"
				: "Updating document…"
		: failed
			? "Failed to read document"
			: done
				? "Read document"
				: "Reading document…";
	return (
		<span className="my-1 inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-[11px] text-neutral-600">
			{isWrite ? <PencilLine size={11} /> : <BookOpen size={11} />}
			{label}
		</span>
	);
}

function chatError(error: Error) {
	if (!(error instanceof StreamHttpError)) return error.message;
	switch (error.status) {
		case 413:
			return "This conversation is too long. Start a new chat.";
		case 422:
			return "This document is too large for AI editing.";
		case 429:
			return "Daily AI limit reached. Try again after midnight UTC.";
		case 503:
			return "Unable to check AI usage. Try again later.";
		default:
			return "Could not start the AI assistant. Check your access and try again.";
	}
}

export function ChatPanel({
	docRef,
	onClose,
}: {
	docRef: DocRef;
	onClose?: () => void;
}) {
	const { getToken, sessionClaims } = useAuth();
	// Match ConvexProviderWithClerk. Shared Clerk includes the audience in
	// its normal session. Existing installations may still use the template.
	const nativeConvex = sessionClaims?.aud === "convex";
	const [input, setInput] = useState("");
	const bottomRef = useRef<HTMLDivElement>(null);

	const connection = useMemo(
		() =>
			fetchServerSentEvents("/api/chat", async () => {
				const token = nativeConvex
					? await getToken()
					: await getToken({ template: "convex" });
				if (!token) throw new Error("Sign in again to use the AI assistant.");
				return {
					headers: { Authorization: `Bearer ${token}` },
					body: { docRef },
				};
			}),
		[getToken, docRef, nativeConvex],
	);

	// Changing documents must create a new chat client and clear its history.
	const { messages, sendMessage, isLoading, error, stop, clear } = useChat({
		connection,
		threadId: `${docRef.kind}:${docRef.id}`,
	});

	const submit = () => {
		const text = input.trim();
		if (!text || isLoading) return;
		sendMessage(text);
		setInput("");
		requestAnimationFrame(() =>
			bottomRef.current?.scrollIntoView({ behavior: "smooth" }),
		);
	};

	return (
		<div className="flex h-full min-h-0 flex-col">
			<div className="flex items-center gap-2 border-b border-neutral-200 px-3 py-2 text-sm font-medium">
				<Sparkles size={14} className="text-neutral-500" />
				AI assistant
				{onClose ? (
					<button
						type="button"
						onClick={onClose}
						aria-label="Close AI assistant"
						className="ml-auto rounded-md border border-neutral-200 p-1 text-neutral-500 hover:bg-neutral-100"
					>
						<X size={14} />
					</button>
				) : null}
			</div>

			<div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3">
				{messages.length === 0 ? (
					<p className="text-xs text-neutral-400">
						Ask about this document or tell me what to change. Every AI edit
						saves a version checkpoint first.
					</p>
				) : null}
				{messages.map((message) => (
					<div
						key={message.id}
						className={cn(
							"text-sm",
							message.role === "user"
								? "ml-6 rounded-lg bg-neutral-100 px-3 py-2"
								: "mr-2",
						)}
					>
						{message.parts.map((part, i) => {
							if (part.type === "text" && part.content) {
								return (
									// biome-ignore lint/suspicious/noArrayIndexKey: text parts have no id; the parts array is append-only during a stream, so index is stable
									<p key={`${message.id}-${i}`} className="whitespace-pre-wrap">
										{part.content}
									</p>
								);
							}
							if (part.type === "tool-call") {
								return (
									<div key={part.id}>
										<ToolChip name={part.name} state={part.state} />
									</div>
								);
							}
							return null;
						})}
					</div>
				))}
				{error ? (
					<div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
						{chatError(error)}
						{error instanceof StreamHttpError && error.status === 413 ? (
							<button type="button" className="ml-2 underline" onClick={clear}>
								Start new chat
							</button>
						) : null}
					</div>
				) : null}
				<div ref={bottomRef} />
			</div>

			<div className="border-t border-neutral-200 p-2">
				<div className="flex items-end gap-2">
					<textarea
						value={input}
						onChange={(e) => setInput(e.target.value)}
						onKeyDown={(e) => {
							if (e.key === "Enter" && !e.shiftKey) {
								e.preventDefault();
								submit();
							}
						}}
						disabled={isLoading}
						rows={2}
						placeholder="Ask the assistant…"
						className="min-h-0 flex-1 resize-none rounded-md border border-neutral-200 px-2 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-neutral-300"
					/>
					{isLoading ? (
						<button
							type="button"
							onClick={stop}
							aria-label="Stop"
							className="rounded-md border border-neutral-200 p-2 text-sm hover:bg-neutral-100"
						>
							<Square size={14} />
						</button>
					) : (
						<button
							type="button"
							onClick={submit}
							disabled={!input.trim()}
							aria-label="Send"
							className="rounded-md border border-neutral-200 p-2 text-sm hover:bg-neutral-100 disabled:opacity-40"
						>
							<Send size={14} />
						</button>
					)}
				</div>
			</div>
		</div>
	);
}
