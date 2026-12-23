// Stable codes for account portal clients. Only the code and its parameters
// cross the API boundary. Do not send internal exception text to the caller.
export const accountMessages = {
	serverErrors: {
		signInRequired: "Sign in again to access your account data.",
		accountChanged:
			"Your signed-in account changed. Check the account and try again.",
		invalidCursor: "This export cannot continue. Start a new download.",
		activeChatBudget:
			"Your daily AI allowance is still active. Wait until midnight UTC before deleting your data, then try again before starting another chat.",
	},
};

export type Messages = typeof accountMessages;
export type AccountErrorCode = keyof Messages["serverErrors"];
