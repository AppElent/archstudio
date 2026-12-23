import { RedirectToSignIn, useAuth } from "@clerk/react";
import { ErrorBoundary } from "@sentry/react";
import { useConvexAuth } from "convex/react";
import { type ReactNode, useEffect, useState } from "react";
import { AuthButton } from "./AuthButton";

function Recovery({ children }: { children: ReactNode }) {
	return (
		<div className="mx-auto max-w-md space-y-4 p-6 text-center text-sm text-[var(--auth-fg)]">
			<p role="alert">{children}</p>
			<div className="flex flex-wrap items-center justify-center gap-4">
				<AuthButton type="button" onClick={() => window.location.reload()}>
					Reload page
				</AuthButton>
				<a className="text-[var(--auth-fg)]! underline" href="/">
					Go home
				</a>
			</div>
		</div>
	);
}

function Connecting() {
	const [stalled, setStalled] = useState(false);
	useEffect(() => {
		const timer = setTimeout(() => setStalled(true), 10_000);
		return () => clearTimeout(timer);
	}, []);
	return stalled ? (
		<Recovery>
			Connecting is taking longer than usual. Check your connection and try
			again.
		</Recovery>
	) : (
		<p
			role="status"
			className="p-6 text-center text-sm text-[var(--auth-muted)]"
		>
			Connecting…
		</p>
	);
}

// Clerk controls navigation. Protected subscriptions and mutations mount
// only after Convex confirms the session. Account settings use Clerk alone.
export function SessionGate({
	children,
	signedOut = <RedirectToSignIn />,
	accountOnly = false,
}: {
	children: ReactNode;
	signedOut?: ReactNode;
	accountOnly?: boolean;
}) {
	const { isLoaded, isSignedIn, userId } = useAuth();
	const { isAuthenticated, isLoading } = useConvexAuth();
	if (!isLoaded) return <Connecting />;
	if (!isSignedIn || !userId) return signedOut;
	if (!accountOnly && !isAuthenticated) {
		return isLoading ? (
			<Connecting />
		) : (
			<Recovery>
				We couldn’t connect to your account data. Check your connection and try
				again.
			</Recovery>
		);
	}
	return (
		<ErrorBoundary
			key={userId}
			fallback={
				<Recovery>
					We couldn’t load this page. Check your access and try again.
				</Recovery>
			}
		>
			{children}
		</ErrorBoundary>
	);
}
