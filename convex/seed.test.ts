import { convexTest } from "convex-test";
import { expect, expectTypeOf, test } from "vitest";
import { api, internal } from "./_generated/api";
import { DEMO_DIAGRAMS } from "./lib/seed/diagrams";
import { seedDemo } from "./seed";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");
const USER = "fixture:archstudio:demo";

test("seedDemo inserts the expected roadmaps and diagrams", async () => {
	const t = convexTest(schema, modules);
	const counts = await t.mutation(internal.seed.seedDemo, {});
	expect(counts).toEqual({ roadmaps: 4, diagrams: 7 });

	const { roadmaps, diagrams } = await t.run(async (ctx) => {
		const roadmaps = await ctx.db
			.query("roadmaps")
			.withIndex("by_user", (q) => q.eq("userId", USER))
			.collect();
		const diagrams = await ctx.db
			.query("diagrams")
			.withIndex("by_user", (q) => q.eq("userId", USER))
			.collect();
		return { roadmaps, diagrams };
	});
	expect(roadmaps).toHaveLength(4);
	expect(diagrams).toHaveLength(7);
});

test("seeded items carry their custom field values", async () => {
	const t = convexTest(schema, modules);
	await t.mutation(internal.seed.seedDemo, {});

	const items = await t.run(async (ctx) => {
		const all = await ctx.db
			.query("roadmaps")
			.withIndex("by_user", (q) => q.eq("userId", USER))
			.collect();
		const marketing = all.find((r) => r.name === "Marketing & GTM 2026");
		if (!marketing) throw new Error("Marketing roadmap not seeded");
		return await ctx.db
			.query("items")
			.withIndex("by_roadmap", (q) => q.eq("roadmapId", marketing._id))
			.collect();
	});

	// Edge case: at least one item has an empty multiselect channel value.
	expect(
		items.some(
			(it) => Array.isArray(it.values.channel) && it.values.channel.length === 0,
		),
	).toBe(true);
	// Edge case: at least one item has a budget of 0.
	expect(items.some((it) => it.values.budget === 0)).toBe(true);
});

test("seedDemo is idempotent across re-runs", async () => {
	const t = convexTest(schema, modules);
	await t.mutation(internal.seed.seedDemo, {});
	await t.mutation(internal.seed.seedDemo, {});

	const counts = await t.run(async (ctx) => ({
		roadmaps: (await ctx.db.query("roadmaps").collect()).length,
		diagrams: (await ctx.db.query("diagrams").collect()).length,
		items: (await ctx.db.query("items").collect()).length,
		lanes: (await ctx.db.query("lanes").collect()).length,
		fields: (await ctx.db.query("fields").collect()).length,
	}));

	// Two runs must equal one run — the wipe removed the first run's rows.
	expect(counts.roadmaps).toBe(4);
	expect(counts.diagrams).toBe(7);
	expect(counts.items).toBeGreaterThan(0);
	expect(counts.lanes).toBeGreaterThan(0);
	expect(counts.fields).toBeGreaterThan(0);
});

test("only internal callers can refresh the dedicated demo fixtures", async () => {
	expectTypeOf<typeof api>().not.toHaveProperty("seed");
	expect(seedDemo.isInternal).toBe(true);
	expect(seedDemo).not.toHaveProperty("isPublic");
	const t = convexTest(schema, modules);
	const owner = t.withIdentity({ subject: "user_seed_test" });
	const roadmapId = await owner.mutation(api.roadmaps.create, {
		name: "Keep roadmap",
		startDate: 1,
		endDate: 100,
	});
	const diagramId = await owner.mutation(api.diagrams.create, {
		title: "Keep diagram",
		type: "mermaid",
		source: "graph TD",
	});
	const shared = DEMO_DIAGRAMS.find((d) => d.shareToken)?.shareToken;
	if (!shared?.startsWith("fixture-")) throw new Error("Missing shared fixture");
	const legacy = shared.slice("fixture-".length);
	await t.run((ctx) => ctx.db.patch(diagramId, { visibility: "link", shareToken: legacy }));
	const before = await owner.query(api.roadmaps.getBundle, { roadmapId });
	await expect(
		// @ts-expect-error The removed caller-selected target must also fail at runtime.
		t.mutation(internal.seed.seedDemo, { userId: "user_seed_test" }),
	).rejects.toThrow();
	await t.mutation(internal.seed.seedDemo, {});
	await t.mutation(internal.seed.seedDemo, {});
	expect(await owner.query(api.roadmaps.getBundle, { roadmapId })).toEqual(before);
	expect(await t.query(api.sharing.getPublicDiagram, { shareToken: legacy })).toMatchObject({ _id: diagramId });
	expect(await t.query(api.sharing.getPublicDiagram, { shareToken: shared })).toMatchObject({ userId: USER });
	expect(await t.run((ctx) => ctx.db.get(roadmapId))).toMatchObject({ name: "Keep roadmap" });
	expect(await t.run((ctx) => ctx.db.get(diagramId))).toMatchObject({ title: "Keep diagram" });
});
