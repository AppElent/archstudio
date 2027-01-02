import type { Auth } from "convex/server";
import { ConvexError } from "convex/values";
import type { AccountErrorCode } from "../../src/lib/accountMessages";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

/** Returns the authenticated user's id (Clerk subject), or throws. */
export async function requireUser(
	ctx: QueryCtx | MutationCtx,
): Promise<string> {
	const identity = await ctx.auth.getUserIdentity();
	if (!identity) {
		throw new Error("Not authenticated");
	}
	return identity.subject;
}

/** Verifies the caller owns the roadmap; returns the user id and the roadmap doc. */
export async function requireRoadmapOwner(
	ctx: QueryCtx | MutationCtx,
	roadmapId: Id<"roadmaps">,
): Promise<{ userId: string; roadmap: Doc<"roadmaps"> }> {
	const userId = await requireUser(ctx);
	const roadmap = await ctx.db.get(roadmapId);
	if (!roadmap || roadmap.userId !== userId) {
		throw new Error("Roadmap not found or access denied");
	}
	return { userId, roadmap };
}

/** Verifies the caller owns the diagram; returns the user id and the diagram doc. */
export async function requireDiagramOwner(
	ctx: QueryCtx | MutationCtx,
	diagramId: Id<"diagrams">,
): Promise<{ userId: string; diagram: Doc<"diagrams"> }> {
	const userId = await requireUser(ctx);
	const diagram = await ctx.db.get(diagramId);
	if (!diagram || diagram.userId !== userId) {
		throw new Error("Diagram not found or access denied");
	}
	return { userId, diagram };
}

export async function requirePortalUser(ctx: QueryCtx): Promise<string> {
	const identity = await ctx.auth.getUserIdentity();
	if (!identity) throw new ConvexError({ code: "signInRequired" satisfies AccountErrorCode });
	return identity.subject;
}

// Test-data gate (docs/standards/test-data.md). True only when the caller's
// verified `email` claim is on TEST_DATA_EMAILS (comma-separated, trimmed,
// case-insensitive). Anything else is false: no identity, no email, an
// unverified email, or an unset, empty or comma-only list.

/** Parses TEST_DATA_EMAILS into lowercase entries; blanks are dropped. */
export function parseTestDataEmails(value: string | undefined): string[] {
	return (value ?? "")
		.split(",")
		.map((entry) => entry.trim().toLowerCase())
		.filter((entry) => entry.length > 0);
}

/** Whether `email` is on the list. A missing or blank email never matches. */
export function isTestDataEmail(
	email: string | undefined,
	list: string | undefined,
): boolean {
	const normalized = email?.trim().toLowerCase();
	if (!normalized) return false;
	return parseTestDataEmails(list).includes(normalized);
}

/** The server-side gate. `list` defaults to the deployment's TEST_DATA_EMAILS. */
export async function testDataAllowed(
	ctx: { auth: Auth },
	list: string | undefined = process.env.TEST_DATA_EMAILS,
): Promise<boolean> {
	const identity = await ctx.auth.getUserIdentity();
	if (!identity || identity.emailVerified !== true) return false;
	return isTestDataEmail(identity.email, list);
}

/** Returns the caller's id when the gate allows test data, or throws. */
export async function requireTestDataUser(ctx: MutationCtx): Promise<string> {
	const identity = await ctx.auth.getUserIdentity();
	if (!identity || !(await testDataAllowed(ctx))) {
		throw new ConvexError({
			code: "testDataUnavailable" satisfies AccountErrorCode,
		});
	}
	return identity.subject;
}
