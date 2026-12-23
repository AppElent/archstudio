import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { blocker, exportData, purge, summarize } from "./lib/account";
import { requireUser } from "./lib/auth";

export const summary = query({
	args: {},
	handler: async (ctx) => summarize(ctx, await requireUser(ctx)),
});
export const deletionBlocker = query({
	args: {},
	handler: async (ctx) => blocker(ctx, await requireUser(ctx)),
});
export const exportPage = query({
	args: { cursor: v.union(v.string(), v.null()) },
	handler: async (ctx, { cursor }) =>
		exportData(ctx, await requireUser(ctx), cursor),
});
export const deleteAppData = mutation({
	args: { expectedSubject: v.string() },
	handler: async (ctx, { expectedSubject }) => {
		const subject = await requireUser(ctx);
		if (subject !== expectedSubject) throw new Error("Account changed");
		const reason = await blocker(ctx, subject);
		if (reason) throw new Error(reason.code);
		return purge(ctx, subject);
	},
});
