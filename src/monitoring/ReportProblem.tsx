import { getFeedback } from "@sentry/react";
import { useState } from "react";
import { AuthButton } from "@/integrations/clerk/AuthButton";

export function ReportProblem() {
	const [unavailable, setUnavailable] = useState(false);
	const [busy, setBusy] = useState(false);
	async function open() {
		setUnavailable(false);
		setBusy(true);
		try {
			const feedback = getFeedback();
			if (!feedback) {
				setUnavailable(true);
				return;
			}
			const form = await feedback.createForm();
			form.appendToDom();
			form.open();
		} catch {
			setUnavailable(true);
		} finally {
			setBusy(false);
		}
	}
	return (
		<div>
			<AuthButton type="button" variant="ghost" loading={busy} onClick={open}>
				Report a problem
			</AuthButton>
			{unavailable && (
				<p role="status" className="mt-2 text-sm text-[var(--auth-muted)]">
					Problem reporting is unavailable here. Please try again later.
				</p>
			)}
		</div>
	);
}
