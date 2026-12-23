// @vitest-environment jsdom
import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ForgotPasswordForm } from "./ForgotPasswordForm";

const signIn = vi.hoisted(() => ({
	create: vi.fn(),
	resetPasswordEmailCode: {
		sendCode: vi.fn(),
		verifyCode: vi.fn(),
		submitPassword: vi.fn(),
	},
	status: "complete",
	finalize: vi.fn(),
}));
vi.mock("@clerk/react", () => ({ useSignIn: () => ({ signIn }) }));
afterEach(cleanup);

it("preserves the account and new password across a rejected code and finalizes before continuing", async () => {
	const onSuccess = vi.fn();
	const reset = signIn.resetPasswordEmailCode;
	const ok = { error: null };
	signIn.create.mockResolvedValue(ok);
	reset.sendCode.mockResolvedValue(ok);
	reset.verifyCode
		.mockResolvedValueOnce({ error: { errors: [{ message: "Invalid code" }] } })
		.mockResolvedValue(ok);
	reset.submitPassword.mockResolvedValue(ok);
	signIn.finalize.mockResolvedValue(ok);
	const { container } = render(<ForgotPasswordForm onSuccess={onSuccess} />);
	const change = (name: string, value: string) =>
		fireEvent.change(screen.getByLabelText(name), { target: { value } });
	change("Email", "planner@example.org");
	fireEvent.click(screen.getByText("Send code"));
	await screen.findByLabelText("Code");
	expect(
		container.querySelector<HTMLInputElement>('input[autocomplete="username"]')
			?.value,
	).toBe("planner@example.org");
	expect(
		screen.getByLabelText("New password").getAttribute("autocomplete"),
	).toBe("new-password");
	change("Code", "000001");
	change("New password", "a new test password");
	fireEvent.click(screen.getByText("Reset password"));
	expect((await screen.findByRole("alert")).textContent).toBe("Invalid code");
	expect(reset.submitPassword).not.toHaveBeenCalled();
	expect(onSuccess).not.toHaveBeenCalled();
	change("Code", "000002");
	fireEvent.click(screen.getByText("Reset password"));
	await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce());
	expect(reset.verifyCode).toHaveBeenLastCalledWith({ code: "000002" });
	expect(reset.submitPassword).toHaveBeenCalledWith({
		password: "a new test password",
	});
	expect(signIn.finalize).toHaveBeenCalledBefore(onSuccess);
});
