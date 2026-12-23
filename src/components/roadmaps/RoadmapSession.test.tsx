// @vitest-environment jsdom
import {
	createMemoryHistory,
	createRootRoute,
	createRoute,
	createRouter,
	RouterProvider,
} from "@tanstack/react-router";
import { act, cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { Route as RoadmapRoute } from "@/routes/roadmaps/$id";

vi.mock("@clerk/react", () => ({
	useAuth: () => ({ isLoaded: true, isSignedIn: true, userId: "first" }),
	RedirectToSignIn: () => null,
}));
vi.mock("convex/react", () => ({
	useConvexAuth: () => ({ isAuthenticated: true, isLoading: false }),
	useMutation: () => vi.fn(),
	useQuery: (_ref: unknown, { roadmapId }: { roadmapId: string }) => {
		if (roadmapId === "missing") throw new Error("Roadmap unavailable");
		return undefined;
	},
}));
vi.mock("@/components/AppShell", () => ({
	AppShell: ({ children }: { children: ReactNode }) => children,
}));
afterEach(cleanup);

it("can load another roadmap after a query error without reloading the browser", async () => {
	const root = createRootRoute();
	const roadmap = createRoute({
		getParentRoute: () => root,
		path: "/roadmaps/$id",
		component: RoadmapRoute.options.component,
	});
	const router = createRouter({
		routeTree: root.addChildren([roadmap]),
		history: createMemoryHistory({ initialEntries: ["/roadmaps/missing"] }),
	});
	render(<RouterProvider router={router} />);
	await screen.findByText(/couldn’t load this page/);
	await act(async () => {
		await router.navigate({ to: "/roadmaps/$id", params: { id: "available" } });
	});
	expect(screen.getByText("Loading…")).toBeDefined();
	expect(screen.queryByRole("alert")).toBeNull();
});
