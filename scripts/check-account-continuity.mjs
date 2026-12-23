import { readFileSync } from "node:fs";
import { checkContinuity } from "./account-continuity.mjs";

try {
	const result = checkContinuity(JSON.parse(readFileSync(0, "utf8")));
	console.log(JSON.stringify(result));
} catch {
	console.error(
		"Invalid rehearsal or changed ownership. Stop before changing Clerk.",
	);
	process.exitCode = 1;
}
