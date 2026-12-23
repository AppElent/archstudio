import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireUser } from "./lib/auth";

/** Round-trip probe: returns the caller's id, or throws if unauthenticated. */
export const me = query({
	args: {},
	handler: async (ctx) => {
		const userId = await requireUser(ctx);
		return { userId };
	},
});

const DAILY_REQUESTS = 10;
const DAY_MS = 86_400_000;

/** Reserve before opening the stream. A failed or cancelled run still counts.
 * The caller can only spend their own allowance. Convex serializes concurrent
 * reservations via the indexed read and write in the same mutation.
 */
export const reserveChat = mutation({
	args: {},
	returns: v.boolean(),
	handler: async (ctx) => {
		const userId = await requireUser(ctx);
		const day = Math.floor(Date.now() / DAY_MS);
		const usage = await ctx.db
			.query("aiUsage")
			.withIndex("by_user", (q) => q.eq("userId", userId))
			.unique();
		const requests = usage?.day === day ? usage.requests : 0;
		if (requests >= DAILY_REQUESTS) return false;
		const next = { day, requests: requests + 1 };
		if (usage) await ctx.db.patch(usage._id, next);
		else await ctx.db.insert("aiUsage", { userId, ...next });
		return true;
	},
});
