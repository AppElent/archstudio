import { convexTest } from "convex-test";
import { expect, test } from "vitest";
import { accountMessages } from "../src/lib/accountMessages";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");
const portal = api.accountPortal;
const subject = "owner-example";
const expectedSubject = subject;

test("no account is created by a portal visit and anonymous calls fail", async () => {
	const t = convexTest(schema, modules);
	const user = t.withIdentity({ subject });
	await expect(t.query(portal.summary, {})).rejects.toThrow("signInRequired");
	expect(await user.query(portal.summary, {})).toBeNull();
	expect(await user.query(portal.exportPage, { cursor: null })).toEqual({
		contract: 1,
		app: "archstudio",
		tables: {},
		next: null,
	});
	expect(await user.query(portal.deletionBlocker, {})).toBeNull();
	expect(
		await user.mutation(portal.deleteAppData, { expectedSubject }),
	).toEqual({ done: true });
	expect(await user.query(portal.summary, {})).toBeNull();
	await expect(
		user.query(portal.exportPage, { cursor: "[-1,null]" }),
	).rejects.toThrow("invalidCursor");
});

test("export and bounded deletion stay with the caller across pages, children and versions", async () => {
	const t = convexTest(schema, modules);
	const user = t.withIdentity({ subject });
	const other = t.withIdentity({ subject: "other" });
	const privateDiagram = await other.mutation(api.diagrams.create, {
		title: "Theirs",
		type: "mermaid",
	});
	await user.mutation(api.roadmaps.create, {
		name: "Plan",
		startDate: 1,
		endDate: 2,
	});
	for (let i = 0; i < 8; i++) {
		const diagramId = await user.mutation(api.diagrams.create, {
			title: `Own ${i}`,
			type: "mermaid",
		});
		await user.mutation(api.diagramVersions.create, {
			diagramId,
			label: "Start",
		});
		await user.mutation(api.diagrams.enableShare, { diagramId });
	}
	const summary = await user.query(portal.summary, {});
	expect(summary?.counts).toContainEqual({
		key: "diagrams",
		count: 1,
		more: true,
	});
	const rows: Record<string, unknown[]> = {};
	let cursor: string | null = null;
	for (let i = 0; i < 30; i++) {
		const page: {
			app: string;
			tables: Record<string, unknown[]>;
			next: string | null;
		} = await user.query(portal.exportPage, { cursor });
		expect(page.app).toBe("archstudio");
		expect(JSON.stringify(page.tables)).not.toMatch(
			/Theirs|shareToken|owner-example|_id|diagramId|roadmapId/,
		);
		for (const [table, docs] of Object.entries(page.tables)) {
			rows[table] ??= [];
			rows[table].push(...docs);
		}
		cursor = page.next;
		if (cursor === null) break;
	}
	expect(cursor).toBeNull();
	expect(rows.diagrams).toHaveLength(8);
	expect(rows.diagramVersions).toHaveLength(8);
	expect(rows.roadmaps).toHaveLength(1);
	expect(rows.fields.length).toBeGreaterThan(0);
	await expect(
		other.mutation(portal.deleteAppData, { expectedSubject }),
	).rejects.toThrow("accountChanged");
	expect(
		await user.mutation(portal.deleteAppData, { expectedSubject }),
	).toEqual({ done: false });
	let done = false;
	for (let i = 0; i < 30 && !done; i++)
		({ done } = await user.mutation(portal.deleteAppData, { expectedSubject }));
	expect(done).toBe(true);
	expect(await user.query(portal.summary, {})).toBeNull();
	expect(
		(await other.query(api.diagrams.get, { diagramId: privateDiagram })).title,
	).toBe("Theirs");
});

test("the current daily chat limit cannot be reset via deletion", async () => {
	const t = convexTest(schema, modules);
	const user = t.withIdentity({ subject });
	const diagramId = await user.mutation(api.diagrams.create, {
		title: "Survives",
		type: "mermaid",
	});
	await user.mutation(api.users.reserveChat, {});
	const reason = await user.query(portal.deletionBlocker, {});
	const usage = await t.run((ctx) => ctx.db.query("aiUsage").unique());
	if (!usage) throw new Error("Missing test budget");
	expect(reason).toEqual({
		code: "activeChatBudget",
		params: { until: (usage.day + 1) * 86400000 },
	});
	expect(reason && accountMessages.serverErrors[reason.code]).toContain("UTC");
	await expect(
		user.mutation(portal.deleteAppData, { expectedSubject }),
	).rejects.toThrow("activeChatBudget");
	expect((await user.query(api.diagrams.get, { diagramId })).title).toBe(
		"Survives",
	);
	await t.run(async (ctx) => {
		const row = await ctx.db.query("aiUsage").first();
		if (row) await ctx.db.patch(row._id, { day: row.day - 1 });
	});
	expect(await user.query(portal.deletionBlocker, {})).toBeNull();
});

test("export keeps roadmap, lane and dependency links across pages", async () => {
	const t = convexTest(schema, modules);
	const user = t.withIdentity({ subject });
	const roadmapId = await user.mutation(api.roadmaps.create, {
		name: "Plan",
		startDate: 1,
		endDate: 2,
	});
	const lane = await t.run((ctx) => ctx.db.query("lanes").first());
	if (!lane) throw new Error("Missing lane");
	const create = (title: string) =>
		user.mutation(api.items.create, {
			roadmapId,
			laneId: lane._id,
			title,
			startDate: 1,
			endDate: 2,
			values: {},
		});
	const predecessorId = await create("First");
	const successorId = await create("Last");
	await user.mutation(api.dependencies.create, {
		roadmapId,
		predecessorId,
		successorId,
	});
	const rows: Record<string, Record<string, unknown>[]> = {};
	let cursor: string | null = null;
	for (let i = 0; i < 20; i++) {
		const page: { tables: typeof rows; next: string | null } = await user.query(
			portal.exportPage,
			{ cursor },
		);
		for (const [key, docs] of Object.entries(page.tables)) {
			rows[key] ??= [];
			rows[key].push(...docs);
		}
		cursor = page.next;
		if (!cursor) break;
	}
	expect(rows.dependencies[0]).toMatchObject({
		roadmapRef: rows.roadmaps[0].ref,
		predecessorRef: rows.items[0].ref,
		successorRef: rows.items[1].ref,
	});
	expect(rows.items[0].laneRef).toBe(rows.lanes[0].ref);
	expect(rows.items[0].ref).toMatch(/^[a-f0-9]{64}$/);
	expect(JSON.stringify(rows)).not.toContain(predecessorId);
});
