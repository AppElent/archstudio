import assert from "node:assert/strict";
import { loadEnvironmentManifest } from "./lib/env/manifest.mjs";

// Exercise the shared router without reading credentials or contacting a provider.
const manifest = await loadEnvironmentManifest(process.cwd());
assert.deepEqual(manifest.ENV_CONFIG.source.paths, ["/", "/archstudio"]);
assert.equal(manifest.ENV_CONFIG.github.repository, "AppElent/archstudio");
assert.equal(manifest.ENV_CONFIG.worker.name, "archstudio");
const deployments = {
	dev: "quixotic-eel-62",
	production: "fortunate-okapi-118",
};
for (const tier of ["local", "dev", "preview", "production"]) {
	const rows = manifest.placementsFor(tier, { prNumber: "17" });
	const row = (name) => {
		const match = rows.find((item) => item.variable === name);
		assert.ok(match, tier + " needs " + name);
		return match;
	};
	for (const { variable, entry, destination, name } of rows) {
		assert.doesNotMatch(variable, /TEST_USER/);
		if (variable.startsWith("VITE_")) assert.equal(entry.secret, false);
		if (destination.kind === "github") {
			assert.equal(destination.scope, tier === "preview" ? "repo" : tier);
			assert.equal(name, tier === "preview" ? "PREVIEW_" + variable : variable);
		}
	}
	const client = row("VITE_CLERK_PUBLISHABLE_KEY");
	assert.equal(
		row("VITE_CONVEX_URL").suppliedBy,
		["production", "preview"].includes(tier) ? "convex deploy" : null,
	);
	if (tier === "preview")
		assert.ok(!rows.some((item) => item.variable.startsWith("ANTHROPIC_")));
	else {
		const key = row("ANTHROPIC_API_KEY");
		assert.equal(key.entry.secret, true);
		assert.deepEqual(
			key.destination,
			tier === "local"
				? { kind: "file", path: ".dev.vars" }
				: {
						kind: "worker",
						worker: tier === "dev" ? "archstudio-dev" : "archstudio",
					},
		);
	}
	if (tier === "local") {
		assert.deepEqual(client.destination, { kind: "file", path: ".env.local" });
		assert.deepEqual(row("CONVEX_DEPLOYMENT").destination, client.destination);
		assert.ok(rows.every((item) => item.destination.kind === "file"));
		continue;
	}
	assert.equal(client.destination.kind, "github");
	for (const name of ["CONVEX_DEPLOY_KEY", "CLOUDFLARE_API_TOKEN"]) {
		assert.equal(row(name).destination.kind, "github");
		assert.equal(row(name).entry.secret, true);
	}
	assert.deepEqual(
		row("CLERK_JWT_ISSUER_DOMAIN").destination,
		tier === "preview"
			? {
					kind: "convex",
					target: "preview-default",
					project: "eric-jansen:roadmaps",
				}
			: { kind: "convex", target: tier, deployment: deployments[tier] },
	);
}

for (const tier of ["local", "dev", "preview", "production"]) {
	const rows = manifest
		.placementsFor(tier, { prNumber: "17" })
		.filter((row) => row.variable.includes("SENTRY"));
	if (tier !== "production") {
		assert.equal(rows.length, 0);
		continue;
	}
	assert.equal(rows.length, 2);
	for (const row of rows) {
		assert.deepEqual(row.destination, { kind: "github", scope: "production" });
		assert.equal(row.entry.secret, row.variable === "SENTRY_AUTH_TOKEN");
	}
}
