// @vitest-environment jsdom
import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SessionGate } from "./SessionGate";

const clerk = { isLoaded: true, isSignedIn: true, userId: "first" };
const backend = { isLoading: true, isAuthenticated: false };
vi.mock("@clerk/react", () => ({
	useAuth: () => clerk,
	RedirectToSignIn: () => <div>Sign in</div>,
}));
vi.mock("convex/react", () => ({ useConvexAuth: () => backend }));

const subscribe = vi.fn();
function Protected() {
	subscribe();
	return <div>Private</div>;
}

beforeEach(() => {
	subscribe.mockClear();
	Object.assign(clerk, { isLoaded: true, isSignedIn: true, userId: "first" });
	Object.assign(backend, { isLoading: true, isAuthenticated: false });
});
afterEach(() => {
	cleanup();
	vi.useRealTimers();
});

it("never mounts protected children on a timeout or failed handshake and recovers on authentication", () => {
	vi.useFakeTimers();
	const page = () => (
		<SessionGate>
			<Protected />
		</SessionGate>
	);
	const { rerender } = render(page());
	expect(screen.getByRole("status")).toBeDefined();
	act(() => vi.advanceTimersByTime(10_000));
	expect(screen.getByRole("button", { name: "Reload page" })).toBeDefined();
	expect(screen.queryByText("Sign in")).toBeNull();
	backend.isLoading = false;
	rerender(page());
	expect(screen.getByRole("alert").textContent).toContain("account data");
	expect(subscribe).not.toHaveBeenCalled();
	backend.isAuthenticated = true;
	rerender(page());
	expect(screen.getByText("Private")).toBeDefined();
	backend.isAuthenticated = false;
	rerender(page());
	expect(screen.queryByText("Private")).toBeNull();
	backend.isAuthenticated = true;
	rerender(page());
	expect(screen.getByText("Private")).toBeDefined();
});

it("waits for Clerk and clears form state on account change even when backend access is unavailable", () => {
	clerk.isLoaded = false;
	const page = () => (
		<SessionGate accountOnly>
			<input aria-label="Profile" />
		</SessionGate>
	);
	const { rerender } = render(page());
	expect(screen.queryByRole("textbox")).toBeNull();
	clerk.isLoaded = true;
	rerender(page());
	fireEvent.change(screen.getByRole("textbox"), {
		target: { value: "Private" },
	});
	clerk.userId = "second";
	rerender(page());
	expect(screen.queryByDisplayValue("Private")).toBeNull();
	expect(screen.getByRole("textbox")).toBeDefined();
	clerk.isSignedIn = false;
	rerender(page());
	expect(screen.getByText("Sign in")).toBeDefined();
	expect(screen.queryByRole("textbox")).toBeNull();
});
