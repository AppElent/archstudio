import { api } from "@convex/_generated/api";
import type { Id } from "@convex/_generated/dataModel";
import { createFileRoute, Link, useBlocker } from "@tanstack/react-router";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import {
	ArrowLeft,
	PanelLeftClose,
	PanelLeftOpen,
	Sparkles,
} from "lucide-react";
import { type Dispatch, type SetStateAction, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ChatPanel } from "@/components/ai/ChatPanel";
import { CodeEditorPanel } from "@/components/diagrams/CodeEditorPanel";
import { DiagramPreview } from "@/components/diagrams/DiagramPreview";
import { DiagramShareDialog } from "@/components/diagrams/DiagramShareDialog";
import { DiagramVersionManager } from "@/components/diagrams/DiagramVersionManager";
import { DraftDialog } from "@/components/diagrams/DraftDialog";
import { SessionGate } from "@/integrations/clerk/SessionGate";

export const Route = createFileRoute("/diagrams/$id")({
	ssr: false,
	component: DiagramPage,
});

const toolbarBtn =
	"rounded-md border border-neutral-200 px-2.5 py-2 text-sm hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800";

const SAVE_DEBOUNCE_MS = 1000;

function DiagramPage() {
	const { id } = Route.useParams();
	return <DiagramSession key={id} />;
}

type Draft = { source: string; base: string } | null;

// Keep a draft across a lost Convex connection. Changing the account or
// diagram creates a new editor. Never persist private source to local storage.
function DiagramSession() {
	const [draft, setDraft] = useState<Draft>(null);
	// A pending request can outlive the editor during a reconnect.
	const [saving, setSaving] = useState(false);
	const [discardOpen, setDiscardOpen] = useState(false);
	const navigation = useBlocker({
		disabled: !draft,
		enableBeforeUnload: !!draft,
		withResolver: true,
		shouldBlockFn: ({ current, next }) => current.pathname !== next.pathname,
	});
	const leaving = navigation.status === "blocked";
	// Resolve after a save or explicit discard clears the draft. Otherwise
	// a slow destination can let autosave restart before the editor unmounts.
	useEffect(() => {
		if (!draft && navigation.status === "blocked") navigation.proceed();
	}, [draft, navigation]);
	return (
		<>
			<SessionGate>
				<DiagramEditor
					draft={draft}
					setDraft={setDraft}
					saving={saving}
					setSaving={setSaving}
					leaving={leaving}
					onDiscard={() => setDiscardOpen(true)}
				/>
			</SessionGate>
			{draft && (leaving || discardOpen) ? (
				<DraftDialog
					action={leaving ? "leave" : "discard"}
					saving={saving}
					onCancel={() => {
						setDiscardOpen(false);
						navigation.reset?.();
					}}
					onConfirm={() => {
						setDiscardOpen(false);
						setDraft(null);
					}}
				/>
			) : null}
		</>
	);
}

function DiagramEditor({
	draft,
	setDraft,
	saving,
	setSaving,
	leaving,
	onDiscard,
}: {
	saving: boolean;
	setSaving: Dispatch<SetStateAction<boolean>>;
	draft: Draft;
	setDraft: Dispatch<SetStateAction<Draft>>;
	leaving: boolean;
	onDiscard: () => void;
}) {
	const { id } = Route.useParams();
	const diagramId = id as Id<"diagrams">;
	const { isAuthenticated } = useConvexAuth();
	const diagram = useQuery(
		api.diagrams.get,
		isAuthenticated ? { diagramId } : "skip",
	);
	const update = useMutation(api.diagrams.update);

	// After reconnecting, let the user review a surviving draft before saving.
	const [needsRetry, setNeedsRetry] = useState(!!draft);
	const [codeOpen, setCodeOpen] = useState(() =>
		typeof window === "undefined" ? true : window.innerWidth >= 768,
	);
	const [versionsOpen, setVersionsOpen] = useState(false);
	const [shareOpen, setShareOpen] = useState(false);
	const [aiOpen, setAiOpen] = useState(false);

	// A late acknowledgement clears the draft and ends recovery. A new
	// edit should autosave normally, even after the editor remounted.
	if (!draft && needsRetry) setNeedsRetry(false);

	const ready = isAuthenticated && !!diagram;
	useEffect(() => {
		if (!ready || !draft || needsRetry || saving || leaving) return;
		const timer = setTimeout(async () => {
			setSaving(true);
			try {
				await update({
					diagramId,
					source: draft.source,
					expectedSource: draft.base,
				});
				// New typing during the request builds on the acknowledged save.
				setDraft((current) => {
					if (!current || current === draft) return null;
					return { ...current, base: draft.source };
				});
			} catch {
				setNeedsRetry(true);
			} finally {
				setSaving(false);
			}
		}, SAVE_DEBOUNCE_MS);
		return () => clearTimeout(timer);
	}, [
		draft,
		diagramId,
		update,
		ready,
		leaving,
		saving,
		needsRetry,
		setDraft,
		setSaving,
	]);

	if (diagram === undefined) {
		return (
			<AppShell>
				<p className="p-6 text-sm text-neutral-500">Loading…</p>
			</AppShell>
		);
	}

	const source = draft?.source ?? diagram.source;
	const handleSourceChange = (next: string) => {
		setDraft((current) => ({
			source: next,
			base: current?.base ?? diagram.source,
		}));
	};

	return (
		<AppShell>
			<div className="flex h-full flex-col p-4">
				<header className="mb-3 flex flex-wrap items-center gap-2">
					<Link
						to="/diagrams"
						className={toolbarBtn}
						aria-label="Back to diagrams"
					>
						<ArrowLeft size={16} />
					</Link>
					<input
						key={diagram.title}
						id="diagram-title"
						aria-label="Diagram title"
						defaultValue={diagram.title}
						onBlur={(e) => {
							const title = e.target.value.trim();
							if (title && title !== diagram.title) {
								update({ diagramId, title });
							}
						}}
						className="min-w-32 flex-1 rounded-md border border-transparent px-2 py-1.5 text-lg font-semibold hover:border-neutral-200 focus:border-neutral-200 focus:outline-none"
					/>
					<span className="rounded-full border border-neutral-200 px-2 py-0.5 text-[11px] uppercase tracking-wide text-neutral-600 dark:text-neutral-300">
						{diagram.type}
					</span>
					<span className="w-16 text-right text-xs text-neutral-700 dark:text-neutral-300">
						{saving ? "Saving…" : draft ? "Unsaved" : "Saved"}
					</span>
					<button
						type="button"
						className={toolbarBtn}
						onClick={() => setVersionsOpen(true)}
					>
						Versions
					</button>
					<button
						type="button"
						className={toolbarBtn}
						onClick={() => setShareOpen(true)}
					>
						Share
					</button>
					<button
						type="button"
						className={toolbarBtn}
						onClick={() => setAiOpen((v) => !v)}
						aria-label={aiOpen ? "Close AI assistant" : "Open AI assistant"}
					>
						<Sparkles size={16} />
					</button>
					<button
						type="button"
						className={toolbarBtn}
						onClick={() => setCodeOpen((v) => !v)}
						aria-label={codeOpen ? "Collapse code panel" : "Expand code panel"}
					>
						{codeOpen ? (
							<PanelLeftClose size={16} />
						) : (
							<PanelLeftOpen size={16} />
						)}
					</button>
				</header>

				{needsRetry && draft && !saving ? (
					<div
						role="alert"
						className="mb-3 flex flex-wrap items-center gap-2 text-sm"
					>
						{diagram.source !== draft.base ? (
							<details className="min-w-0 max-w-full">
								<summary className="cursor-pointer">
									The saved diagram changed. Compare it with your draft before
									replacing it.
								</summary>
								<pre className="max-h-40 overflow-auto p-2">
									{diagram.source}
								</pre>
							</details>
						) : (
							"Changes haven’t been saved. Review your draft before retrying."
						)}
						<button
							type="button"
							className={toolbarBtn}
							onClick={() => {
								setDraft({ ...draft, base: diagram.source });
								setNeedsRetry(false);
							}}
						>
							{diagram.source !== draft.base
								? "Replace saved diagram"
								: "Retry save"}
						</button>
						<button type="button" className={toolbarBtn} onClick={onDiscard}>
							Discard draft
						</button>
					</div>
				) : null}
				<div className="flex h-[calc(100dvh-180px)] min-h-[320px] flex-col overflow-hidden rounded-lg border border-neutral-200 bg-white text-neutral-900 md:flex-row">
					{codeOpen ? (
						<div className="h-[45%] border-b border-neutral-200 md:h-auto md:w-[38%] md:min-w-[260px] md:border-b-0 md:border-r">
							<CodeEditorPanel
								value={source}
								language={diagram.type}
								onChange={handleSourceChange}
							/>
						</div>
					) : null}
					<div className="min-h-0 min-w-0 flex-1">
						<DiagramPreview type={diagram.type} source={source} />
					</div>
					{aiOpen ? (
						<div className="h-[45%] border-t border-neutral-200 md:h-auto md:w-[320px] md:shrink-0 md:border-t-0 md:border-l">
							<ChatPanel
								docRef={{ kind: "diagram", id: diagramId }}
								onClose={() => setAiOpen(false)}
							/>
						</div>
					) : null}
				</div>
			</div>

			<DiagramVersionManager
				diagramId={diagramId}
				open={versionsOpen}
				onOpenChange={setVersionsOpen}
			/>
			<DiagramShareDialog
				diagram={diagram}
				open={shareOpen}
				onOpenChange={setShareOpen}
			/>
		</AppShell>
	);
}
