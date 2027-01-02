import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { SEEDERS } from "./lib/seed";

// Reserved fixture namespace, separate from Clerk subjects. Never accept a
// target account from the caller or reuse a real account for demo data.
const DEMO_USER_ID = "fixture:archstudio:demo";

export const seedDemo = internalMutation({
	args: {},
	returns: v.record(v.string(), v.number()),
	handler: async (ctx) => {
		// The namespace holds only fixtures, some seeded before the marker.
		for (const seeder of SEEDERS) {
			await seeder.clear(ctx, DEMO_USER_ID, { includeUnmarked: true });
		}
		const counts: Record<string, number> = {};
		for (const seeder of SEEDERS) {
			counts[seeder.name] = await seeder.seed(ctx, DEMO_USER_ID, {
				shareToken: (fixture) => fixture,
			});
		}
		return counts;
	},
});
