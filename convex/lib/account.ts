import { ConvexError, type Infer, v } from "convex/values";
import type { AccountErrorCode } from "../../src/lib/accountMessages";
import type { Doc, TableNames } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

// Owner indexes also cover archived documents and versions whose parent has gone.
// Remove children before their parents. Keep the budget intact until the last batch.
const registry = {
	dependencies: "by_user",
	items: "by_user",
	fields: "by_user",
	lanes: "by_user",
	milestones: "by_user",
	roadmapVersions: "by_user",
	diagramVersions: "by_user",
	diagrams: "by_user",
	roadmaps: "by_user",
	aiUsage: "by_user",
} satisfies Record<TableNames, "by_user">;
const tables = Object.keys(registry) as TableNames[];
function owned(ctx: QueryCtx, userId: string, table: TableNames) {
	return ctx.db
		.query(table)
		.withIndex(registry[table], (q) => q.eq("userId", userId));
}

export async function summarize(ctx: QueryCtx, userId: string) {
	const counts = [];
	let found = false;
	for (const key of tables) {
		// A snapshot can fill a whole Convex document. Read at most one per kind.
		const first = await owned(ctx, userId, key).first();
		if (first) found = true;
		counts.push({
			key,
			count: first ? 1 : 0,
			more: !!first && key !== "aiUsage",
		});
	}
	return found ? { contract: 1, lastActiveAt: null, counts } : null;
}

export const deletionBlockerResult = v.union(
	v.null(),
	v.object({
		code: v.literal("activeChatBudget" satisfies AccountErrorCode),
		params: v.object({ until: v.number() }),
	}),
);

export async function blocker(
	ctx: QueryCtx,
	userId: string,
): Promise<Infer<typeof deletionBlockerResult>> {
	// Clearing today's counter would let a signed-in caller reset the daily spend limit.
	const usage = await owned(ctx, userId, "aiUsage").first();
	if (
		usage &&
		"day" in usage &&
		usage.day >= Math.floor(Date.now() / 86400000)
	) {
		return {
			code: "activeChatBudget",
			params: { until: (usage.day + 1) * 86400000 },
		};
	}
	return null;
}

function readStep(cursor: string | null) {
	if (cursor === null) return { index: 0, after: null };
	let parsed: unknown;
	try {
		parsed = JSON.parse(cursor);
	} catch {
		throw new ConvexError({ code: "invalidCursor" satisfies AccountErrorCode });
	}
	if (
		!Array.isArray(parsed) ||
		parsed.length !== 2 ||
		!Number.isInteger(parsed[0]) ||
		parsed[0] < 0 ||
		parsed[0] >= tables.length ||
		(parsed[1] !== null && typeof parsed[1] !== "string")
	) {
		throw new ConvexError({ code: "invalidCursor" satisfies AccountErrorCode });
	}
	return { index: Number(parsed[0]), after: parsed[1] as string | null };
}

// These export-only references join related rows across pages without exposing
// database IDs, login subjects, share tokens or invite credentials.
async function reference(id: string) {
	const digest = await crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(id),
	);
	return Array.from(new Uint8Array(digest), (byte) =>
		byte.toString(16).padStart(2, "0"),
	).join("");
}
async function portable(doc: Doc<TableNames>) {
	const result: Record<string, unknown> = { ref: await reference(doc._id) };
	for (const [key, value] of Object.entries(doc)) {
		if (
			key.startsWith("_") ||
			["userId", "ownerId", "createdBy", "token", "shareToken"].includes(key)
		)
			continue;
		if (key.endsWith("Id") && typeof value === "string")
			result[`${key.slice(0, -2)}Ref`] = await reference(value);
		else result[key] = value;
	}
	return result;
}

export async function exportData(
	ctx: QueryCtx,
	userId: string,
	cursor: string | null,
) {
	const result = { contract: 1, app: "archstudio" };
	if (cursor === null && !(await summarize(ctx, userId)))
		return { ...result, tables: {}, next: null };
	const { index, after } = readStep(cursor);
	const table = tables[index];
	const page = await owned(ctx, userId, table).paginate({
		cursor: after,
		numItems: 3,
	});
	const next = page.isDone
		? index + 1 < tables.length
			? JSON.stringify([index + 1, null])
			: null
		: JSON.stringify([index, page.continueCursor]);
	return {
		...result,
		tables: { [table]: await Promise.all(page.page.map(portable)) },
		next,
	};
}

export async function purge(ctx: MutationCtx, userId: string) {
	for (const table of tables) {
		const rows = await owned(ctx, userId, table).take(4);
		if (!rows.length) continue;
		for (const row of rows) await ctx.db.delete(row._id);
		return { done: false };
	}
	return { done: true };
}
