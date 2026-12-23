import { getFeedback } from "@sentry/react";
import { useEffect, useRef, useState } from "react";
import { AuthButton } from "@/integrations/clerk/AuthButton";

export function ReportProblem() {
	const [unavailable, setUnavailable] = useState(false);
	const [busy, setBusy] = useState(false);
	const dialog = useRef<{ removeFromDom: () => void } | null>(null);
	const mounted = useRef(false);
	useEffect(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
			dialog.current?.removeFromDom();
			dialog.current = null;
		};
	}, []);
	async function open() {
		setUnavailable(false);
		setBusy(true);
		try {
			const feedback = getFeedback();
			if (!feedback) {
				setUnavailable(true);
				return;
			}
			const form = await feedback.createForm({
				onFormClose: () => {
					if (dialog.current === form) {
						form.removeFromDom();
						dialog.current = null;
					}
				},
			});
			if (!mounted.current) return;
			dialog.current?.removeFromDom();
			dialog.current = form;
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
