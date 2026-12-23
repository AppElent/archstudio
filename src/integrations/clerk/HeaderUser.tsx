import { Show, useClerk, useUser } from "@clerk/react";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

// Disclosure pattern: a toggle button that reveals account links/actions.
// Escape, outside clicks, and focus leaving close it; Escape refocuses the trigger.
export default function HeaderUser({ above = false }: { above?: boolean }) {
	const { user } = useUser();
	const { signOut } = useClerk();
	const [open, setOpen] = useState(false);
	const rootRef = useRef<HTMLDivElement>(null);
	const triggerRef = useRef<HTMLButtonElement>(null);
	const panelId = useId();
	const initials = (
		user?.firstName?.[0] ??
		user?.primaryEmailAddress?.emailAddress?.[0] ??
		"?"
	).toUpperCase();

	useEffect(() => {
		if (!open) {
			return;
		}

		function onKeyDown(e: KeyboardEvent) {
			if (e.key === "Escape") {
				setOpen(false);
				triggerRef.current?.focus();
			}
		}
		function closeOutside(e: PointerEvent | FocusEvent) {
			if (!rootRef.current?.contains(e.target as Node)) {
				setOpen(false);
			}
		}

		document.addEventListener("keydown", onKeyDown);
		document.addEventListener("pointerdown", closeOutside);
		document.addEventListener("focusin", closeOutside);
		return () => {
			document.removeEventListener("keydown", onKeyDown);
			document.removeEventListener("pointerdown", closeOutside);
			document.removeEventListener("focusin", closeOutside);
		};
	}, [open]);

	return (
		<>
			<Show when="signed-in">
				<div ref={rootRef} className="relative">
					<button
						ref={triggerRef}
						type="button"
						onClick={() => setOpen((v) => !v)}
						className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--auth-accent)] text-sm font-medium text-[var(--auth-accent-fg)]"
						aria-label="Account menu"
						aria-expanded={open}
						aria-controls={panelId}
					>
						{initials}
					</button>
					<div
						id={panelId}
						hidden={!open}
						className={cn(
							above ? "bottom-full left-0 mb-2" : "right-0 mt-2",
							"absolute z-50 w-40 rounded-[var(--auth-radius)] border border-[var(--auth-border)] bg-[var(--auth-card-bg)] p-1 shadow-md",
						)}
					>
						<a
							href="/account"
							onClick={() => setOpen(false)}
							className="block rounded px-3 py-2 text-sm text-[var(--auth-fg)] hover:bg-[var(--auth-hover-bg)]"
						>
							Account
						</a>
						<button
							type="button"
							onClick={() => signOut()}
							className="block w-full rounded px-3 py-2 text-left text-sm text-[var(--auth-fg)] hover:bg-[var(--auth-hover-bg)]"
						>
							Sign out
						</button>
					</div>
				</div>
			</Show>
			<Show when="signed-out">
				<a
					href="/sign-in"
					className="text-sm font-medium text-[var(--auth-fg)] hover:underline"
				>
					Sign in
				</a>
			</Show>
		</>
	);
}
