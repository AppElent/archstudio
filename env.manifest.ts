// The shared folder supplies Clerk and Cloudflare. Project overrides win.
// Never switch a live issuer before verifying account ownership.
export const ENV_CONFIG = {
	appName: "archstudio",
	source: { paths: ["/", "/archstudio"] },
	convex: {
		project: "eric-jansen:roadmaps",
		deployments: { dev: "quixotic-eel-62", production: "fortunate-okapi-118" },
	},
	worker: { name: "archstudio" },
	github: { repository: "AppElent/archstudio" },
};

export const ENVIRONMENTS = ["local", "dev", "preview", "production"] as const;
const web = ["local", "dev", "preview", "production"];
const deployed = ["dev", "preview", "production"];

export const ENTRIES = [
	{
		key: "sentryDsn",
		infisicalKey: "sentry-dsn",
		description: "App-specific public DSN for browser and Worker errors.",
		optional: true,
		secret: false,
		lands: { "vite-build": { name: "VITE_SENTRY_DSN", environments: ["production"] } },
	},
	{
		key: "sentryAuthToken",
		infisicalKey: "sentry-auth-token",
		description: "Upload source maps in the production build only.",
		optional: true,
		secret: true,
		lands: { workflow: { name: "SENTRY_AUTH_TOKEN", environments: ["production"] } },
	},
	{
		key: "clerkPublishableKey",
		infisicalKey: "clerk-publishable-key",
		description: "AppElent Clerk public key for the matching tier.",
		secret: false,
		lands: {
			"vite-build": { name: "VITE_CLERK_PUBLISHABLE_KEY", environments: web },
		},
	},
	{
		key: "clerkJwtIssuerDomain",
		infisicalKey: "clerk-jwt-issuer-domain",
		description: "Clerk issuer for the Convex audience. Local and dev share one backend.",
		secret: false,
		lands: {
			"convex-functions": {
				name: "CLERK_JWT_ISSUER_DOMAIN",
				environments: ["dev", "preview", "production"],
			},
		},
	},
	{
		// In-app test data (docs/standards/test-data.md). Production lists the
		// owner's account; dev (shared with local) and previews the test account.
		// Staging does not exist here. Revoke with "," (an empty value is skipped).
		key: "testDataEmails",
		infisicalKey: "test-data-emails",
		description: "Comma-separated accounts that may load and clear test data; set \",\" to turn it off (an empty value is skipped)",
		optional: true,
		secret: false,
		lands: {
			"convex-functions": {
				name: "TEST_DATA_EMAILS",
				environments: ["dev", "preview", "production"],
			},
		},
	},
	{
		key: "convexUrl",
		infisicalKey: "convex-url",
		description: "Client URL of this app's development backend.",
		secret: false,
		lands: {
			"vite-build": {
				name: "VITE_CONVEX_URL",
				environments: web,
				suppliedIn: { preview: "convex deploy", production: "convex deploy" },
			},
		},
	},
	{
		key: "convexDeployment",
		infisicalKey: "convex-deployment",
		description: "Development selector for local Convex tooling.",
		secret: false,
		lands: {
			"local-tooling": { name: "CONVEX_DEPLOYMENT", environments: ["local"] },
		},
	},
	{
		key: "convexDeployKey",
		infisicalKey: "convex-deploy-key",
		description: "App-specific dev, preview or production deploy key for CI.",
		secret: true,
		lands: { workflow: { name: "CONVEX_DEPLOY_KEY", environments: deployed } },
	},
	{
		key: "cloudflareApiToken",
		infisicalKey: "cloudflare-account-token",
		description: "Cloudflare deployment token for the selected tier.",
		secret: true,
		lands: { workflow: { name: "CLOUDFLARE_API_TOKEN", environments: deployed } },
	},
	{
		key: "cloudflareAccountId",
		infisicalKey: "cloudflare-account-id",
		description: "Cloudflare account for this Worker.",
		secret: false,
		lands: { workflow: { name: "CLOUDFLARE_ACCOUNT_ID", environments: deployed } },
	},
	{
		key: "anthropicApiKey",
		infisicalKey: "anthropic-api-key",
		description: "Optional server-only chat credential. Never sent to a preview or client.",
		secret: true,
		optional: true,
		lands: {
			"worker-runtime": { name: "ANTHROPIC_API_KEY", environments: ["local", "dev", "production"] },
		},
	},
	{
		key: "anthropicModel",
		infisicalKey: "anthropic-model",
		description: "Optional server-only model override. Defaults to claude-sonnet-5-5.",
		secret: false,
		optional: true,
		lands: {
			"worker-runtime": { name: "ANTHROPIC_MODEL", environments: ["local", "dev", "production"] },
		},
	},
];
