import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { SEEDERS } from "./lib/seed";
import { ClearBudget } from "./lib/seed/types";

// Reserved fixture namespace, separate from Clerk subjects. Never accept a
// target account from the caller or reuse a real account for demo data.
const DEMO_USER_ID = "fixture:archstudio:demo";

export const seedDemo = internalMutation({
	args: {},
	returns: v.record(v.string(), v.number()),
	handler: async (ctx) => {
		// The namespace holds only fixtures, some seeded before the marker.
		const budget = new ClearBudget();
		for (const seeder of SEEDERS) {
			if (
				!(await seeder.clear(ctx, DEMO_USER_ID, budget, {
					includeUnmarked: true,
				}))
			) {
				// Progress is committed; the next run continues the cleanup.
				return {};
			}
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
