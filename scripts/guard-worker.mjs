import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const tier = process.argv[2];
assert.ok(
	["dev", "pr", "production"].includes(tier),
	"Unknown Worker environment",
);
const config = JSON.parse(readFileSync("dist/server/wrangler.json", "utf8"));
const live = tier === "production";
assert.equal(
	config.name,
	live ? "archstudio" : `archstudio-${tier}`,
	"Wrong Worker",
);
assert.equal(config.route, undefined, "Unexpected single route");
assert.deepEqual(
	config.routes,
	live ? [{ pattern: "archstudio.appelent.nl", custom_domain: true }] : [],
	"Unexpected Worker routes",
);
assert.equal(config.workers_dev, true);
