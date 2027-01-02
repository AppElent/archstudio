// @vitest-environment jsdom
import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { ConvexError } from "convex/values";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TestDataSettings } from "./TestDataSettings";

const backend = { isAuthenticated: true, isLoading: false };
const read = vi.fn();
const load = vi.fn();
const clear = vi.fn();
const capture = vi.fn();

vi.mock("@sentry/react", () => ({
	captureException: (...args: unknown[]) => capture(...args),
}));

vi.mock("convex/react", () => ({
	useConvexAuth: () => backend,
	useQuery: (...args: unknown[]) => read(...args),
	useMutation: (ref: unknown) => (String(ref).includes("load") ? load : clear),
}));
vi.mock("@convex/_generated/api", () => ({
	api: {
		testData: {
			availability: "testData:availability",
			load: "testData:load",
			clear: "testData:clear",
		},
	},
}));

beforeEach(() => {
	backend.isAuthenticated = true;
	read.mockReset().mockReturnValue({ available: true });
	load.mockReset().mockResolvedValue({ status: "done" });
	clear.mockReset().mockResolvedValue({ status: "done" });
	capture.mockReset();
});
afterEach(cleanup);

it("stays hidden until Convex is authenticated and says the account is allowed", () => {
	backend.isAuthenticated = false;
	read.mockReturnValue(undefined);
	const { container, rerender } = render(<TestDataSettings />);
	expect(read).toHaveBeenLastCalledWith("testData:availability", "skip");
	expect(container.innerHTML).toBe("");

	backend.isAuthenticated = true;
	read.mockReturnValue({ available: false });
	rerender(<TestDataSettings />);
	expect(read).toHaveBeenLastCalledWith("testData:availability", {});
	expect(container.innerHTML).toBe("");
});

it("loads only after confirmation and reports success", async () => {
	render(<TestDataSettings />);
	fireEvent.click(screen.getByRole("button", { name: "Load test data" }));
	expect(
		screen.getByRole("alertdialog", { name: "Load test data?" }),
	).toBeTruthy();
	expect(load).not.toHaveBeenCalled();
	fireEvent.click(screen.getByRole("button", { name: "Load" }));
	await waitFor(() =>
		expect(screen.getByRole("status").textContent).toBe("Test data loaded"),
	);
	expect(load).toHaveBeenCalledTimes(1);
	expect(clear).not.toHaveBeenCalled();
});

it("cancel leaves the data alone", () => {
	render(<TestDataSettings />);
	fireEvent.click(screen.getByRole("button", { name: "Clear test data" }));
	fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
	expect(clear).not.toHaveBeenCalled();
});

it("disables both buttons while running", async () => {
	let finish: (value: { status: "done" }) => void = () => {};
	clear.mockReturnValue(new Promise((resolve) => (finish = resolve)));
	render(<TestDataSettings />);
	fireEvent.click(screen.getByRole("button", { name: "Clear test data" }));
	fireEvent.click(screen.getByRole("button", { name: "Clear" }));
	const busy = await screen.findByRole("button", { name: "Clearing…" });
	expect(busy).toHaveProperty("disabled", true);
	expect(screen.getByRole("button", { name: "Load test data" })).toHaveProperty(
		"disabled",
		true,
	);
	finish({ status: "done" });
	await waitFor(() =>
		expect(screen.getByRole("status").textContent).toBe("Test data cleared"),
	);
});

it("shows catalog copy for a refusal and a generic message otherwise", async () => {
	clear.mockRejectedValueOnce(new ConvexError({ code: "testDataUnavailable" }));
	render(<TestDataSettings />);
	fireEvent.click(screen.getByRole("button", { name: "Clear test data" }));
	fireEvent.click(screen.getByRole("button", { name: "Clear" }));
	await waitFor(() =>
		expect(screen.getByRole("alert").textContent).toBe(
			"Test data is not available for this account.",
		),
	);

	expect(capture).not.toHaveBeenCalled();

	const unexpected = new Error("internal detail");
	load.mockRejectedValueOnce(unexpected);
	fireEvent.click(screen.getByRole("button", { name: "Load test data" }));
	fireEvent.click(screen.getByRole("button", { name: "Load" }));
	await waitFor(() =>
		expect(screen.getByRole("alert").textContent).toBe(
			"That didn't work. Try again.",
		),
	);
	expect(capture).toHaveBeenCalledWith(unexpected);
});

it("sends one call per confirmation and asks for another when cleanup is unfinished", async () => {
	clear
		.mockResolvedValueOnce({ status: "running" })
		.mockResolvedValueOnce({ status: "done" });
	render(<TestDataSettings />);
	fireEvent.click(screen.getByRole("button", { name: "Clear test data" }));
	fireEvent.click(screen.getByRole("button", { name: "Clear" }));
	await waitFor(() =>
		expect(screen.getByRole("status").textContent).toBe(
			"Part of the test data is cleared. Clear again to finish.",
		),
	);
	expect(clear).toHaveBeenCalledTimes(1);
	fireEvent.click(screen.getByRole("button", { name: "Clear test data" }));
	fireEvent.click(screen.getByRole("button", { name: "Clear" }));
	await waitFor(() =>
		expect(screen.getByRole("status").textContent).toBe("Test data cleared"),
	);
	expect(clear).toHaveBeenCalledTimes(2);
});

it("an unfinished load asks for another load and never calls again on its own", async () => {
	load.mockResolvedValue({ status: "running" });
	render(<TestDataSettings />);
	fireEvent.click(screen.getByRole("button", { name: "Load test data" }));
	fireEvent.click(screen.getByRole("button", { name: "Load" }));
	await waitFor(() =>
		expect(screen.getByRole("status").textContent).toBe(
			"Earlier test data is partly cleared. Load again to finish.",
		),
	);
	expect(load).toHaveBeenCalledTimes(1);
	expect(capture).not.toHaveBeenCalled();
});
