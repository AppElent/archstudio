import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireTestDataUser, testDataAllowed } from "./lib/auth";
import { SEEDERS } from "./lib/seed";

// In-app test data (docs/standards/test-data.md). Rows are marked test-data
// containers; load and clear never touch the caller's other rows.

/** Whether the signed-in account may load test data. Signed out is false. */
export const availability = query({
	args: {},
	returns: v.object({ available: v.boolean() }),
	handler: async (ctx) => ({ available: await testDataAllowed(ctx) }),
});

/** Replaces the caller's earlier test data with a fresh set. */
export const load = mutation({
	args: {},
	returns: v.record(v.string(), v.number()),
	handler: async (ctx) => {
		const userId = await requireTestDataUser(ctx);
		for (const seeder of SEEDERS) {
			await seeder.clear(ctx, userId);
		}
		const counts: Record<string, number> = {};
		for (const seeder of SEEDERS) {
			counts[seeder.name] = await seeder.seed(ctx, userId, {
				// Share tokens are unique across accounts; never reuse the fixture's.
				shareToken: () => crypto.randomUUID().replace(/-/g, ""),
			});
		}
		return counts;
	},
});

/** Removes the caller's test data, including what they added inside it. */
export const clear = mutation({
	args: {},
	returns: v.null(),
	handler: async (ctx) => {
		const userId = await requireTestDataUser(ctx);
		for (const seeder of SEEDERS) {
			await seeder.clear(ctx, userId);
		}
		return null;
	},
});
