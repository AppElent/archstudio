import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AuthCard } from "@/integrations/clerk/AuthCard";
import { ForgotPasswordForm } from "@/integrations/clerk/ForgotPasswordForm";

export const Route = createFileRoute("/forgot-password")({
	ssr: false,
	component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
	const navigate = useNavigate();
	return (
		<AuthCard title="Reset your password">
			<ForgotPasswordForm onSuccess={() => navigate({ to: "/dashboard" })} />
		</AuthCard>
	);
}
