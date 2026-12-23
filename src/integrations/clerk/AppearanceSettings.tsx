import { useUser } from "@clerk/react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import {
	applyThemeMode,
	getInitialMode,
	setThemeMode,
	type ThemeMode,
} from "@/lib/theme";
import { cn } from "@/lib/utils";

const OPTIONS: { mode: ThemeMode; label: string; icon: typeof Sun }[] = [
	{ mode: "light", label: "Light", icon: Sun },
	{ mode: "auto", label: "Auto", icon: Monitor },
	{ mode: "dark", label: "Dark", icon: Moon },
];

export function AppearanceSettings() {
	const [mode, setMode] = useState<ThemeMode>("auto");
	const { user } = useUser();

	useEffect(() => {
		setMode(getInitialMode());
	}, []);

	useEffect(() => {
		if (mode !== "auto") {
			return;
		}

		const media = window.matchMedia("(prefers-color-scheme: dark)");
		const onChange = () => applyThemeMode("auto");

		media.addEventListener("change", onChange);
		return () => {
			media.removeEventListener("change", onChange);
		};
	}, [mode]);

	function selectMode(next: ThemeMode) {
		setMode(next);
		setThemeMode(next);
		if (user) {
			user
				.update({ unsafeMetadata: { ...user.unsafeMetadata, theme: next } })
				.catch(() => {
					// non-fatal: local theme already applied
				});
		}
	}

	return (
		<section className="rm-panel p-4">
			<p className="rm-label">Appearance</p>
			<p className="mt-1 text-sm text-[var(--auth-muted)]">
				Choose how ArchStudio looks. Auto follows your system setting.
			</p>
			<div className="mt-3 inline-flex gap-1 rounded-md border border-[var(--auth-border)] p-1">
				{OPTIONS.map(({ mode: optionMode, label, icon: Icon }) => (
					<button
						key={optionMode}
						type="button"
						onClick={() => selectMode(optionMode)}
						aria-pressed={mode === optionMode}
						className={cn(
							"flex items-center gap-1.5 rounded px-3 py-1.5 text-sm transition",
							mode === optionMode
								? "bg-[var(--auth-fg)] text-[var(--auth-bg)]"
								: "text-[var(--auth-fg)] hover:bg-[var(--auth-hover-bg)]",
						)}
					>
						<Icon size={15} /> {label}
					</button>
				))}
			</div>
		</section>
	);
}
