import { readFileSync } from "node:fs";

// The Cloudflare Vite plugin chooses the Worker at build time.
const config = JSON.parse(readFileSync("dist/server/wrangler.json", "utf8"));
if (
	config.name !== "archstudio-dev" ||
	config.route ||
	config.routes?.length
) {
	throw new Error(
		"Expected the archstudio-dev Worker without production routes.",
	);
}
