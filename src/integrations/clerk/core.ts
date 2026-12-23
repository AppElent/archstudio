interface ClerkLikeError {
	errors?: { longMessage?: string; message?: string }[];
}

/** Extract a readable message from a thrown Clerk error (or any error). */
export function clerkErrorMessage(
	err: unknown,
	fallback = "Something went wrong.",
): string {
	const e = err as ClerkLikeError;
	const first = e?.errors?.[0];
	return first?.longMessage ?? first?.message ?? fallback;
}

/**
 * Clerk Core 3 resource methods resolve to `{ error }` instead of throwing.
 * Rethrowing keeps each form's single try/catch the one error path, and the
 * error (a `ClerkAPIResponseError` with `errors[]`) still reads through
 * `clerkErrorMessage`.
 */
export async function orThrow(
	pending: Promise<{ error: unknown }>,
): Promise<void> {
	const { error } = await pending;
	if (error) {
		throw error;
	}
}
