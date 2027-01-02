import type { MutationCtx } from "../../_generated/server";

export interface SeedOptions {
	/**
	 * Returns the share token for a link-shared seed row, given its fixed
	 * fixture token. Test data for real accounts needs a fresh token each load:
	 * share tokens are unique across every account.
	 */
	shareToken(fixture: string): string;
}

export interface ClearOptions {
	/**
	 * Also remove unmarked rows. Only for the reserved demo fixture namespace,
	 * which holds rows seeded before the test-data marker existed. Never set it
	 * for a real account: their unmarked rows are real data.
	 */
	includeUnmarked?: boolean;
}

/**
 * One seedable object type. Each module owns its demo data, knows its own child
 * tables/indexes, and reports how many top-level rows it created. Every row it
 * seeds is a test-data container (`isTestData: true`); children go with it.
 */
export interface Seeder {
	/** Stable key used in the seed counts map. */
	name: string;
	/** Delete the user's test-data containers with their children and versions. */
	clear(ctx: MutationCtx, userId: string, options?: ClearOptions): Promise<void>;
	/** Insert this seeder's marked demo content; returns the number of top-level rows. */
	seed(ctx: MutationCtx, userId: string, options: SeedOptions): Promise<number>;
}
