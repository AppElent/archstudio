import { getDocumentSize } from "convex/values";
import type { Doc, TableNames } from "../../_generated/dataModel";
import type { MutationCtx } from "../../_generated/server";

/** Every seeded container's name says it is test data. */
export const TEST_NAME_PREFIX = "[Test] ";

/** Rows read per cleanup query. A row can be close to 1 MiB (snapshots). */
export const CLEAR_PAGE = 4;

/**
 * Bounds one transaction's cleanup under Convex's limits (16 MiB read, 16,000
 * documents written). Deleting a row reads it again, so a row counts twice:
 * twice the byte budget plus one full page of the largest documents stays
 * below the read limit. Cleanup stops once it is spent; the
 * caller runs another step in a new transaction.
 */
export class ClearBudget {
	private bytes = 0;
	private docs = 0;

	constructor(
		private readonly maxBytes = 3 * 1024 * 1024,
		private readonly maxDocs = 2000,
	) {}

	/** Records a deleted row by its stored size in bytes. */
	spend(row: Doc<TableNames>): void {
		this.bytes += getDocumentSize(row);
		this.docs += 1;
	}

	get exhausted(): boolean {
		return this.bytes >= this.maxBytes || this.docs >= this.maxDocs;
	}
}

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
	/**
	 * Deletes the user's test-data containers with their children and versions,
	 * within `budget`. Returns true when none are left, false when the budget ran
	 * out first; calling again continues where it stopped.
	 */
	clear(
		ctx: MutationCtx,
		userId: string,
		budget: ClearBudget,
		options?: ClearOptions,
	): Promise<boolean>;
	/** Insert this seeder's marked demo content; returns the number of top-level rows. */
	seed(ctx: MutationCtx, userId: string, options: SeedOptions): Promise<number>;
}
