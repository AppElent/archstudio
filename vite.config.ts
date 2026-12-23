import { cloudflare } from "@cloudflare/vite-plugin";
import { sentryVitePlugin } from "@sentry/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const uploadToken =
	process.env.GITHUB_ACTIONS === "true" &&
	process.env.SENTRY_UPLOAD === "production" &&
	process.env.GITHUB_REF === "refs/heads/main" &&
	process.env.VITE_SENTRY_DSN
		? process.env.SENTRY_AUTH_TOKEN
		: undefined;
const release = process.env.GITHUB_SHA
	? `archstudio@${process.env.GITHUB_SHA}`
	: undefined;
const config = defineConfig({
	define: { "import.meta.env.VITE_SENTRY_RELEASE": JSON.stringify(release) },
	build: { sourcemap: "hidden" },
	server: { port: process.env.PORT ? Number(process.env.PORT) : 3000 },
	resolve: { tsconfigPaths: true },
	plugins: [
		devtools(),
		cloudflare({ viteEnvironment: { name: "ssr" } }),
		tailwindcss(),
		tanstackStart(),
		viteReact(),
		sentryVitePlugin({
			org: "appelent",
			project: "archstudio",
			authToken: uploadToken,
			disable: !uploadToken,
			release: { name: release },
			sourcemaps: { assets: ["dist/**/*.js", "dist/**/*.map"] },
			telemetry: false,
		}),
	],
});

export default config;
