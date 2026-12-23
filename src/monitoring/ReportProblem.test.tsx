// @vitest-environment jsdom
import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ReportProblem } from "./ReportProblem";

const feedback = vi.hoisted(() => vi.fn());
vi.mock("@sentry/react", () => ({ getFeedback: feedback }));
afterEach(() => {
	cleanup();
	feedback.mockReset();
});
it("opens the account feedback form", async () => {
	const form = { open: vi.fn(), removeFromDom: vi.fn(), appendToDom: vi.fn() };
	feedback.mockReturnValue({ createForm: async () => form });
	render(<ReportProblem />);
	fireEvent.click(screen.getByRole("button", { name: "Report a problem" }));
	await waitFor(() => expect(form.open).toHaveBeenCalledOnce());
	expect(form.appendToDom).toHaveBeenCalledOnce();
});
it("explains disabled reporting and failed form loads", async () => {
	feedback.mockReturnValueOnce(undefined).mockReturnValueOnce({
		createForm: async () => {
			throw new Error("offline");
		},
	});
	render(<ReportProblem />);
	for (let i = 0; i < 2; i++) {
		fireEvent.click(screen.getByRole("button", { name: "Report a problem" }));
		expect((await screen.findByRole("status")).textContent).toContain(
			"unavailable",
		);
	}
});
