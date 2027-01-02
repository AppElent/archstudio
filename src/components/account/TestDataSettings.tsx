import { api } from "@convex/_generated/api";
import { captureException } from "@sentry/react";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { AlertDialog } from "radix-ui";
import { useState } from "react";
import { accountMessages } from "@/lib/accountMessages";

const copy = accountMessages.testData;

/**
 * Each call clears a bounded amount and returns "running" while marked rows
 * are left; 50 steps cover about 150 MiB of test data.
 */
const MAX_STEPS = 50;

type Action = "load" | "clear";
type Result =
	{ kind: "success"; text: string } | { kind: "error"; text: string };

const DIALOG: Record<
	Action,
	{
		title: string;
		body: string;
		confirm: string;
		trigger: string;
		busy: string;
		done: string;
	}
> = {
	load: {
		title: copy.loadConfirmTitle,
		body: copy.loadConfirmBody,
		confirm: copy.loadConfirm,
		trigger: copy.load,
		busy: copy.loading,
		done: copy.loaded,
	},
	clear: {
		title: copy.clearConfirmTitle,
		body: copy.clearConfirmBody,
		confirm: copy.clearConfirm,
		trigger: copy.clear,
		busy: copy.clearing,
		done: copy.cleared,
	},
};

/**
 * Resolves a server failure to catalog copy; never shows raw server text.
 * Unexpected failures (not a ConvexError) are reported.
 */
function failureText(caught: unknown): string {
	if (!(caught instanceof ConvexError)) {
		captureException(caught);
	} else {
		const code = (caught.data as { code?: unknown } | null)?.code;
		if (typeof code === "string" && code in accountMessages.serverErrors) {
			return accountMessages.serverErrors[
				code as keyof typeof accountMessages.serverErrors
			];
		}
	}
	return copy.failed;
}

/**
 * Settings "Test data" section (docs/standards/test-data.md). Convex decides
 * who sees it; the mutations check the same gate again.
 */
export function TestDataSettings() {
	const { isAuthenticated } = useConvexAuth();
	const availability = useQuery(
		api.testData.availability,
		isAuthenticated ? {} : "skip",
	);
	const load = useMutation(api.testData.load);
	const clear = useMutation(api.testData.clear);
	const [running, setRunning] = useState<Action | null>(null);
	const [result, setResult] = useState<Result | null>(null);

	if (!availability?.available) return null;

	async function run(action: Action) {
		setRunning(action);
		setResult(null);
		try {
			const call = action === "load" ? load : clear;
			for (let step = 0; step < MAX_STEPS; step++) {
				const { status } = await call({});
				if (status === "done") {
					setResult({ kind: "success", text: DIALOG[action].done });
					return;
				}
			}
			throw new Error(
				`Test data ${action} did not finish in ${MAX_STEPS} steps`,
			);
		} catch (caught) {
			setResult({ kind: "error", text: failureText(caught) });
		} finally {
			setRunning(null);
		}
	}

	return (
		<section className="rm-panel p-4" aria-labelledby="test-data-title">
			<p id="test-data-title" className="rm-label">
				{copy.title}
			</p>
			<p className="mt-1 text-sm text-[var(--auth-muted)]">
				{copy.description}
			</p>
			<div className="mt-3 flex flex-wrap items-start gap-3">
				<ConfirmAction
					action="load"
					running={running}
					onConfirm={() => run("load")}
				/>
				<ConfirmAction
					action="clear"
					running={running}
					onConfirm={() => run("clear")}
				/>
			</div>
			{result?.kind === "success" ? (
				<p role="status" className="mt-3 text-sm text-[var(--auth-muted)]">
					{result.text}
				</p>
			) : null}
			{result?.kind === "error" ? (
				<p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-400">
					{result.text}
				</p>
			) : null}
		</section>
	);
}

function ConfirmAction({
	action,
	running,
	onConfirm,
}: {
	action: Action;
	running: Action | null;
	onConfirm: () => void;
}) {
	const text = DIALOG[action];
	const destructive = action === "clear";
	const busy = running === action;
	return (
		<AlertDialog.Root>
			<AlertDialog.Trigger
				disabled={running !== null}
				aria-busy={busy}
				className={
					destructive
						? "inline-flex min-h-11 items-center justify-center rounded-[var(--auth-radius)] border border-red-700 px-4 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:opacity-60 dark:border-red-400 dark:text-red-400 dark:hover:bg-red-950"
						: "inline-flex min-h-11 items-center justify-center rounded-[var(--auth-radius)] bg-[var(--auth-accent)] px-4 py-2 text-sm font-medium text-[var(--auth-accent-fg)] transition hover:opacity-90 disabled:opacity-60"
				}
			>
				{busy ? text.busy : text.trigger}
			</AlertDialog.Trigger>
			<AlertDialog.Portal>
				<AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
				<AlertDialog.Content className="rm-panel fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[min(26rem,92vw)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto p-5 text-neutral-900 shadow-xl dark:text-neutral-100">
					<AlertDialog.Title className="text-lg font-semibold">
						{text.title}
					</AlertDialog.Title>
					<AlertDialog.Description className="mt-2 text-sm leading-6 text-neutral-700 dark:text-neutral-300">
						{text.body}
					</AlertDialog.Description>
					<div className="mt-5 flex flex-wrap justify-end gap-3">
						<AlertDialog.Cancel className="min-h-11 rounded-lg border border-[var(--auth-border)] px-3 py-2 text-sm font-medium hover:bg-[var(--auth-hover-bg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500">
							{copy.cancel}
						</AlertDialog.Cancel>
						<AlertDialog.Action
							className={
								destructive
									? "min-h-11 rounded-lg bg-red-700 px-3 py-2 text-sm font-medium text-white hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
									: "rm-btn-primary min-h-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
							}
							onClick={onConfirm}
						>
							{text.confirm}
						</AlertDialog.Action>
					</div>
				</AlertDialog.Content>
			</AlertDialog.Portal>
		</AlertDialog.Root>
	);
}
