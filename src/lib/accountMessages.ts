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
		testDataUnavailable: "Test data is not available for this account.",
	},
	// Settings "Test data" section (docs/standards/test-data.md). The app ships
	// English only. "Your other data stays" is a promise clear must keep.
	testData: {
		title: "Test data",
		description:
			"Load sample data to try the app. Clearing removes only test data and what you added to it.",
		load: "Load test data",
		loadConfirmTitle: "Load test data?",
		loadConfirmBody:
			"This replaces earlier test data, including what you added to it. Your other data stays.",
		loadConfirm: "Load",
		loading: "Loading…",
		loaded: "Test data loaded",
		loadUnfinished:
			"Earlier test data is partly cleared. Load again to finish.",
		clear: "Clear test data",
		clearConfirmTitle: "Clear test data?",
		clearConfirmBody:
			"This removes all test data, including what you added to it. Your other data stays.",
		clearConfirm: "Clear",
		clearing: "Clearing…",
		cleared: "Test data cleared",
		clearUnfinished: "Part of the test data is cleared. Clear again to finish.",
		cancel: "Cancel",
		failed: "That didn't work. Try again.",
	},
};

export type Messages = typeof accountMessages;
export type AccountErrorCode = keyof Messages["serverErrors"];
