import { useUser } from "@clerk/react";
import { isInitialized, setUser } from "@sentry/react";
import { useEffect } from "react";

export function ReportingUser() {
	const { user } = useUser();
	const id = user?.id;
	useEffect(() => {
		if (!isInitialized()) return;
		setUser(id ? { id } : null);
		return () => setUser(null);
	}, [id]);
	return null;
}
