import { v } from "convex/values";
import { internal } from "./_generated/api";
import {
	internalMutation,
	type MutationCtx,
	mutation,
	query,
} from "./_generated/server";
import { requireTestDataUser, testDataAllowed } from "./lib/auth";
import { SEEDERS } from "./lib/seed";
import { ClearBudget } from "./lib/seed/types";

// In-app test data (docs/standards/test-data.md). Rows are marked test-data
// containers; load and clear never touch the caller's other rows. Cleanup is
// bounded per transaction: when test data outgrows one, the rest runs in
// scheduled steps. The gate runs in the public mutation, before scheduling.

const next = v.union(v.literal("seed"), v.literal("none"));
const status = v.object({
	status: v.union(v.literal("done"), v.literal("running")),
});

/** Whether the signed-in account may load test data. Signed out is false. */
export const availability = query({
	args: {},
	returns: v.object({ available: v.boolean() }),
	handler: async (ctx) => ({ available: await testDataAllowed(ctx) }),
});

/** Replaces the caller's earlier test data with a fresh set. */
export const load = mutation({
	args: {},
	returns: status,
	handler: async (ctx) => ({
		status: await advance(ctx, await requireTestDataUser(ctx), "seed"),
	}),
});

/** Removes the caller's test data, including what they added inside it. */
export const clear = mutation({
	args: {},
	returns: status,
	handler: async (ctx) => ({
		status: await advance(ctx, await requireTestDataUser(ctx), "none"),
	}),
});

/** Continues a load or clear that outgrew one transaction. */
export const step = internalMutation({
	args: { userId: v.string(), then: next },
	returns: v.null(),
	handler: async (ctx, { userId, then }) => {
		await advance(ctx, userId, then);
		return null;
	},
});

/**
 * Runs one bounded cleanup step. Seeds only once no test data is left, in the
 * same transaction, so every load ends with exactly one set.
 */
async function advance(
	ctx: MutationCtx,
	userId: string,
	then: "seed" | "none",
): Promise<"done" | "running"> {
	const budget = new ClearBudget();
	for (const seeder of SEEDERS) {
		if (!(await seeder.clear(ctx, userId, budget))) {
			await ctx.scheduler.runAfter(0, internal.testData.step, { userId, then });
			return "running";
		}
	}
	if (then === "seed") {
		for (const seeder of SEEDERS) {
			await seeder.seed(ctx, userId, {
				// Share tokens are unique across accounts; never reuse the fixture's.
				shareToken: () => crypto.randomUUID().replace(/-/g, ""),
			});
		}
	}
	return "done";
}
