// @vitest-environment jsdom
import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
} from "@testing-library/react";
import type { ComponentType, ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Route } from "@/routes/diagrams/$id";

const update = vi.fn();
const read = vi.fn();
const backend = { isAuthenticated: true, isLoading: false };
const block = vi.fn();
const params = { id: "one" };

vi.mock("@clerk/react", () => ({
	useAuth: () => ({ isLoaded: true, isSignedIn: true, userId: "first" }),
	RedirectToSignIn: () => null,
}));
vi.mock("convex/react", () => ({
	useConvexAuth: () => backend,
	useQuery: (...args: unknown[]) => read(...args),
	useMutation: () => update,
}));
vi.mock("@tanstack/react-router", () => ({
	createFileRoute: () => (options: unknown) => ({
		options,
		useParams: () => params,
	}),
	useBlocker: (options: unknown) => block(options),
	Link: () => null,
}));
vi.mock("@/components/AppShell", () => ({
	AppShell: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/ai/ChatPanel", () => ({ ChatPanel: () => null }));
vi.mock("./DiagramShareDialog", () => ({ DiagramShareDialog: () => null }));
vi.mock("./DiagramVersionManager", () => ({
	DiagramVersionManager: () => null,
}));
vi.mock("./DiagramPreview", () => ({ DiagramPreview: () => null }));
vi.mock("./CodeEditorPanel", () => ({
	CodeEditorPanel: ({
		value,
		onChange,
	}: {
		value: string;
		onChange: (text: string) => void;
	}) => (
		<textarea
			aria-label="Diagram"
			value={value}
			onChange={(e) => onChange(e.target.value)}
		/>
	),
}));

const Page = Route.options.component as ComponentType;
function typeDraft(value: string) {
	fireEvent.change(screen.getByLabelText("Diagram"), { target: { value } });
}
async function debounce() {
	await act(async () => {
		await vi.advanceTimersByTimeAsync(1100);
	});
}

beforeEach(() => {
	vi.useFakeTimers();
	params.id = "one";
	backend.isAuthenticated = true;
	read.mockImplementation(() => ({
		source: `Original ${params.id}`,
		title: "Example",
		type: "mermaid",
	}));
});
afterEach(() => {
	cleanup();
	vi.resetAllMocks();
	vi.useRealTimers();
});

it("preserves a draft on disconnect and waits for review before submitting it", async () => {
	const { rerender } = render(<Page />);
	typeDraft("Draft");
	expect(block).toHaveBeenLastCalledWith(
		expect.objectContaining({ disabled: false, enableBeforeUnload: true }),
	);
	backend.isAuthenticated = false;
	rerender(<Page />);
	expect(screen.queryByDisplayValue("Draft")).toBeNull();
	await debounce();
	backend.isAuthenticated = true;
	rerender(<Page />);
	expect(screen.getByDisplayValue("Draft")).toBeDefined();
	await debounce();
	expect(update).not.toHaveBeenCalled();
	fireEvent.click(screen.getByText("Retry save"));
	await debounce();
	expect(update).toHaveBeenCalledWith({ diagramId: "one", source: "Draft" });
});

it("does not apply the previous document's pending save to another diagram", async () => {
	const { rerender } = render(<Page />);
	typeDraft("Draft");
	params.id = "two";
	rerender(<Page />);
	expect(screen.getByDisplayValue("Original two")).toBeDefined();
	await debounce();
	expect(update).not.toHaveBeenCalled();
});

it("keeps a failed save visible and does not retry in a loop", async () => {
	update.mockRejectedValueOnce(new Error("offline"));
	render(<Page />);
	typeDraft("Draft");
	await debounce();
	expect(screen.getByDisplayValue("Draft")).toBeDefined();
	expect(screen.getByRole("alert").textContent).toContain("Retry save");
	expect(screen.queryByText("Saved")).toBeNull();
	await debounce();
	expect(update).toHaveBeenCalledOnce();
});
