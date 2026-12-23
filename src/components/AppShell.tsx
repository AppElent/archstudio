import { RedirectToSignIn, Show } from "@clerk/react";
import { BottomTabBar } from "./BottomTabBar";
import { Sidebar } from "./Sidebar";

export function AppShell({ children }: { children: React.ReactNode }) {
	return (
		<>
			<Show when="signed-in">
				<div className="flex min-h-screen bg-neutral-50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100">
					<Sidebar />
					<main className="min-w-0 flex-1 pb-16 sm:pb-0">{children}</main>
					<BottomTabBar />
				</div>
			</Show>
			<Show when="signed-out">
				<RedirectToSignIn />
			</Show>
		</>
	);
}
