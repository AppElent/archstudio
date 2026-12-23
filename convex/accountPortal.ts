import { ConvexError, v } from "convex/values";
import type { AccountErrorCode } from "../src/lib/accountMessages";
import { mutation, query } from "./_generated/server";
import { blocker, deletionBlockerResult, exportData, purge, summarize } from "./lib/account";
import { requirePortalUser } from "./lib/auth";

export const summary = query({
	args: {},
	returns: v.union(
		v.null(),
		v.object({
			contract: v.number(),
			lastActiveAt: v.union(v.number(), v.null()),
			counts: v.array(
				v.object({ key: v.string(), count: v.number(), more: v.boolean() }),
			),
		}),
	),
	handler: async (ctx) => summarize(ctx, await requirePortalUser(ctx)),
});
export const deletionBlocker = query({
	args: {},
	returns: deletionBlockerResult,
	handler: async (ctx) => blocker(ctx, await requirePortalUser(ctx)),
});
export const exportPage = query({
	args: { cursor: v.union(v.string(), v.null()) },
	returns: v.object({
		contract: v.number(),
		app: v.string(),
		tables: v.record(v.string(), v.array(v.any())),
		next: v.union(v.string(), v.null()),
	}),
	handler: async (ctx, { cursor }) => {
		const caller = await requirePortalUser(ctx);
		if (cursor && cursor.length > 16384)
			throw new ConvexError({ code: "invalidCursor" satisfies AccountErrorCode });
		return exportData(ctx, caller, cursor);
	},
});
export const deleteAppData = mutation({
	args: { expectedSubject: v.string() },
	returns: v.object({ done: v.boolean() }),
	handler: async (ctx, { expectedSubject }) => {
		const subject = await requirePortalUser(ctx);
		if (expectedSubject.length > 512 || subject !== expectedSubject)
			throw new ConvexError({ code: "accountChanged" satisfies AccountErrorCode });
		const reason = await blocker(ctx, subject);
		if (reason) throw new ConvexError(reason);
		return purge(ctx, subject);
	},
});
