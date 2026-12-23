import { SignIn } from "@clerk/react";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/sign-in")({
	ssr: false,
	head: () => ({ meta: [{ title: "Sign in — ArchStudio" }] }),
	component: SignInPage,
});

function SignInPage() {
	return (
		<main className="flex min-h-screen items-center justify-center p-4">
			<SignIn routing="hash" fallbackRedirectUrl="/dashboard" />
		</main>
	);
}
