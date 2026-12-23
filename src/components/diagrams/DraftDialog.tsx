import { AlertDialog } from "radix-ui";
import { useRef } from "react";

type Props = {
	action: "leave" | "discard";
	saving: boolean;
	onCancel: () => void;
	onConfirm: () => void;
};

export function DraftDialog({ action, saving, onCancel, onConfirm }: Props) {
	const previous = useRef<HTMLElement | null>(null);
	const leave = action === "leave";
	return (
		<AlertDialog.Root
			open
			onOpenChange={(open) => {
				if (!open) onCancel();
			}}
		>
			<AlertDialog.Portal>
				<AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
				<AlertDialog.Content
					className="rm-panel fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[min(26rem,92vw)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto p-5 text-neutral-900 shadow-xl dark:text-neutral-100"
					onOpenAutoFocus={() => {
						if (document.activeElement instanceof HTMLElement)
							previous.current = document.activeElement;
					}}
					onCloseAutoFocus={(event) => {
						event.preventDefault();
						if (
							previous.current?.isConnected &&
							previous.current !== document.body
						)
							previous.current.focus();
						else document.getElementById("diagram-title")?.focus();
					}}
				>
					<AlertDialog.Title className="text-lg font-semibold">
						{leave ? "Leave this diagram?" : "Discard this draft?"}
					</AlertDialog.Title>
					<AlertDialog.Description className="mt-2 text-sm leading-6 text-neutral-700 dark:text-neutral-300">
						{saving
							? "A save is still in progress. If you leave now, you may lose unsaved changes."
							: leave
								? "You’ll lose your unsaved changes if you leave."
								: "Your unsaved changes will be lost. The saved diagram won’t change."}
					</AlertDialog.Description>
					<div className="mt-5 flex flex-wrap justify-end gap-3">
						<AlertDialog.Cancel className="rm-btn-primary min-h-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500">
							Cancel
						</AlertDialog.Cancel>
						<button
							type="button"
							className="min-h-11 rounded-lg bg-red-700 px-3 py-2 text-sm font-medium text-white hover:bg-red-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
							onClick={onConfirm}
						>
							{leave ? "Leave diagram" : "Discard draft"}
						</button>
					</div>
				</AlertDialog.Content>
			</AlertDialog.Portal>
		</AlertDialog.Root>
	);
}
