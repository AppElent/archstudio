import { SignUp } from "@clerk/react";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/sign-up")({
	ssr: false,
	head: () => ({ meta: [{ title: "Create your account — ArchStudio" }] }),
	component: SignUpPage,
});

function SignUpPage() {
	return (
		<main className="flex min-h-screen items-center justify-center p-4">
			<SignUp routing="hash" fallbackRedirectUrl="/dashboard" />
		</main>
	);
}
