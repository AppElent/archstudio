import { convexTest, type TestConvex } from "convex-test";
import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import { isTestDataEmail, parseTestDataEmails, testDataAllowed } from "./lib/auth";
import { DEMO_DIAGRAMS } from "./lib/seed/diagrams";
import { DEMO_ROADMAPS } from "./lib/seed/roadmaps";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

const OWNER = { subject: "user_owner", email: "Owner@Example.com", emailVerified: true };
const SECOND = { subject: "user_second", email: "second@example.com", emailVerified: true };
const OTHER = { subject: "user_other", email: "other@example.com", emailVerified: true };
const LIST = " owner@example.com , SECOND@example.com ";

function identityCtx(identity: Record<string, unknown> | null) {
	return { auth: { getUserIdentity: async () => identity } } as unknown as Parameters<
		typeof testDataAllowed
	>[0];
}

async function expectUnavailable(promise: Promise<unknown>) {
	const error = await promise.then(
		() => null,
		(caught: unknown) => caught,
	);
	expect(error).toBeInstanceOf(ConvexError);
	expect((error as ConvexError<{ code: string }>).data).toEqual({
		code: "testDataUnavailable",
	});
}

describe("the test-data gate", () => {
	test("parses a comma-separated, trimmed, case-insensitive list", () => {
		expect(parseTestDataEmails(LIST)).toEqual(["owner@example.com", "second@example.com"]);
		expect(parseTestDataEmails(",")).toEqual([]);
		expect(parseTestDataEmails("")).toEqual([]);
		expect(parseTestDataEmails(undefined)).toEqual([]);
	});

	test("matches only listed emails", () => {
		expect(isTestDataEmail("owner@example.com", LIST)).toBe(true);
		expect(isTestDataEmail("  OWNER@example.COM ", LIST)).toBe(true);
		expect(isTestDataEmail("other@example.com", LIST)).toBe(false);
		expect(isTestDataEmail("", LIST)).toBe(false);
		expect(isTestDataEmail(undefined, LIST)).toBe(false);
		expect(isTestDataEmail("owner@example.com", ",")).toBe(false);
		expect(isTestDataEmail("owner@example.com", undefined)).toBe(false);
	});

	test("requires a verified email claim on the list", async () => {
		expect(await testDataAllowed(identityCtx(OWNER), LIST)).toBe(true);
		expect(await testDataAllowed(identityCtx(OTHER), LIST)).toBe(false);
		expect(await testDataAllowed(identityCtx(null), LIST)).toBe(false);
		expect(await testDataAllowed(identityCtx({ ...OWNER, email: undefined }), LIST)).toBe(false);
		expect(await testDataAllowed(identityCtx({ ...OWNER, emailVerified: false }), LIST)).toBe(false);
		expect(await testDataAllowed(identityCtx({ ...OWNER, emailVerified: undefined }), LIST)).toBe(
			false,
		);
		expect(await testDataAllowed(identityCtx(OWNER), "")).toBe(false);
		expect(await testDataAllowed(identityCtx(OWNER), ",")).toBe(false);
		expect(await testDataAllowed(identityCtx(OWNER), undefined)).toBe(false);
	});
});

describe("testData functions", () => {
	beforeEach(() => {
		vi.stubEnv("TEST_DATA_EMAILS", LIST);
	});
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	test("availability follows the list and is false when signed out", async () => {
		const t = convexTest(schema, modules);
		expect(await t.query(api.testData.availability, {})).toEqual({ available: false });
		expect(await t.withIdentity(OTHER).query(api.testData.availability, {})).toEqual({
			available: false,
		});
		expect(await t.withIdentity(OWNER).query(api.testData.availability, {})).toEqual({
			available: true,
		});
		vi.stubEnv("TEST_DATA_EMAILS", ",");
		expect(await t.withIdentity(OWNER).query(api.testData.availability, {})).toEqual({
			available: false,
		});
	});

	test("load and clear refuse an unlisted or signed-out caller and write nothing", async () => {
		const t = convexTest(schema, modules);
		await expectUnavailable(t.withIdentity(OTHER).mutation(api.testData.load, {}));
		await expectUnavailable(t.withIdentity(OTHER).mutation(api.testData.clear, {}));
		await expectUnavailable(t.mutation(api.testData.load, {}));
		await expectUnavailable(
			t.withIdentity({ ...OWNER, emailVerified: false }).mutation(api.testData.load, {}),
		);
		const rows = await t.run(async (ctx) => ({
			roadmaps: await ctx.db.query("roadmaps").collect(),
			diagrams: await ctx.db.query("diagrams").collect(),
		}));
		expect(rows).toEqual({ roadmaps: [], diagrams: [] });
	});

	test("load adds a marked set next to real data, twice leaves one set", async () => {
		const t = convexTest(schema, modules);
		const owner = t.withIdentity(OWNER);
		const realRoadmap = await owner.mutation(api.roadmaps.create, {
			name: "Real roadmap",
			startDate: 0,
			endDate: 100,
		});
		const realDiagram = await owner.mutation(api.diagrams.create, {
			title: "Real diagram",
			type: "mermaid",
			source: "graph TD",
		});
		const before = await owner.query(api.roadmaps.getBundle, { roadmapId: realRoadmap });

		expect(await owner.mutation(api.testData.load, {})).toEqual({
			status: "done",
		});
		await owner.mutation(api.testData.load, {});

		const rows = await t.run(async (ctx) => ({
			roadmaps: await ctx.db.query("roadmaps").collect(),
			diagrams: await ctx.db.query("diagrams").collect(),
		}));
		expect(rows.roadmaps).toHaveLength(DEMO_ROADMAPS.length + 1);
		expect(rows.diagrams).toHaveLength(DEMO_DIAGRAMS.length + 1);
		expect(rows.roadmaps.filter((r) => r.isTestData)).toHaveLength(DEMO_ROADMAPS.length);
		expect(rows.diagrams.filter((d) => d.isTestData)).toHaveLength(DEMO_DIAGRAMS.length);
		expect(rows.roadmaps.every((r) => r.userId === OWNER.subject)).toBe(true);
		// Every test container's name says so.
		for (const row of [...rows.roadmaps, ...rows.diagrams]) {
			if (!row.isTestData) continue;
			expect("name" in row ? row.name : row.title).toMatch(/^\[Test\] /);
		}
		expect(await owner.query(api.roadmaps.getBundle, { roadmapId: realRoadmap })).toEqual(before);
		expect(await t.run((ctx) => ctx.db.get(realDiagram))).toMatchObject({
			title: "Real diagram",
		});
	});

	test("clear removes only the caller's test data, including what they added to it", async () => {
		const t = convexTest(schema, modules);
		const owner = t.withIdentity(OWNER);
		const second = t.withIdentity(SECOND);
		const realRoadmap = await owner.mutation(api.roadmaps.create, {
			name: "Real roadmap",
			startDate: 0,
			endDate: 100,
		});
		const realDiagram = await owner.mutation(api.diagrams.create, {
			title: "Real diagram",
			type: "mermaid",
			source: "graph TD",
		});
		await owner.mutation(api.testData.load, {});
		await second.mutation(api.testData.load, {});

		// The owner adds an item and a version inside a test roadmap.
		const testRoadmap = await t.run(async (ctx) =>
			ctx.db
				.query("roadmaps")
				.withIndex("by_user_test", (q) => q.eq("userId", OWNER.subject).eq("isTestData", true))
				.first(),
		);
		if (!testRoadmap) throw new Error("No test roadmap");
		const bundle = await owner.query(api.roadmaps.getBundle, { roadmapId: testRoadmap._id });
		await owner.mutation(api.items.create, {
			roadmapId: testRoadmap._id,
			laneId: bundle.lanes[0]._id,
			title: "Added by hand",
			startDate: 0,
			endDate: 1,
			values: {},
		});
		await owner.mutation(api.roadmapVersions.create, {
			roadmapId: testRoadmap._id,
			label: "Mine",
		});

		expect(await owner.mutation(api.testData.clear, {})).toEqual({
			status: "done",
		});

		const left = await t.run(async (ctx) => ({
			roadmaps: await ctx.db.query("roadmaps").collect(),
			diagrams: await ctx.db.query("diagrams").collect(),
			items: await ctx.db.query("items").collect(),
			versions: await ctx.db.query("roadmapVersions").collect(),
		}));
		const ownerRoadmaps = left.roadmaps.filter((r) => r.userId === OWNER.subject);
		const ownerDiagrams = left.diagrams.filter((d) => d.userId === OWNER.subject);
		expect(ownerRoadmaps.map((r) => r._id)).toEqual([realRoadmap]);
		expect(ownerDiagrams.map((d) => d._id)).toEqual([realDiagram]);
		expect(left.items.some((i) => i.roadmapId === testRoadmap._id)).toBe(false);
		expect(left.versions.some((v) => v.roadmapId === testRoadmap._id)).toBe(false);
		// Another listed account's test data survives.
		expect(left.roadmaps.filter((r) => r.userId === SECOND.subject)).toHaveLength(
			DEMO_ROADMAPS.length,
		);
		expect(left.diagrams.filter((d) => d.userId === SECOND.subject)).toHaveLength(
			DEMO_DIAGRAMS.length,
		);
		// Clearing with nothing left is a no-op.
		await owner.mutation(api.testData.clear, {});
	});

	test("each load gets its own share tokens, never the fixture's", async () => {
		const t = convexTest(schema, modules);
		await t.withIdentity(OWNER).mutation(api.testData.load, {});
		await t.withIdentity(SECOND).mutation(api.testData.load, {});
		const shared = await t.run(async (ctx) => [
			...(await ctx.db.query("roadmaps").collect()),
			...(await ctx.db.query("diagrams").collect()),
		]);
		const tokens = shared.flatMap((row) => (row.shareToken ? [row.shareToken] : []));
		expect(tokens.length).toBeGreaterThan(0);
		expect(new Set(tokens).size).toBe(tokens.length);
		expect(tokens.some((token) => token.startsWith("fixture-"))).toBe(false);
		for (const row of shared) {
			if (!row.shareToken) continue;
			const query = "title" in row ? api.sharing.getPublicDiagram : api.sharing.getPublicRoadmap;
			expect(await t.query(query, { shareToken: row.shareToken })).not.toBeNull();
		}
	});
});

describe("test data that outgrows one transaction", () => {
	beforeEach(() => {
		vi.stubEnv("TEST_DATA_EMAILS", LIST);
	});
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	// Repeats a call as the Settings section does, until it reports done.
	async function untilDone(call: () => Promise<{ status: "done" | "running" }>) {
		const statuses: string[] = [];
		for (let step = 0; step < 50; step++) {
			const { status } = await call();
			statuses.push(status);
			if (status === "done") return statuses;
		}
		throw new Error("did not finish");
	}

	async function bloat(t: TestConvex<typeof schema>, char = "x") {
		// Ten ~320 KiB versions on each test diagram: far above 16 MiB in total.
		// A multibyte character takes three bytes per UTF-16 code unit.
		const source = char.repeat(320 * 1024);
		const diagrams = await t.run((ctx) =>
			ctx.db
				.query("diagrams")
				.withIndex("by_user_test", (q) => q.eq("userId", OWNER.subject).eq("isTestData", true))
				.collect(),
		);
		for (const diagram of diagrams) {
			for (let i = 0; i < 10; i++) {
				await t.run((ctx) =>
					ctx.db.insert("diagramVersions", {
						diagramId: diagram._id,
						userId: OWNER.subject,
						label: `v${i}`,
						kind: "manual",
						snapshot: { title: diagram.title, type: diagram.type, source },
					}),
				);
			}
		}
	}

	test("clear finishes in steps and keeps real data", async () => {
		const t = convexTest({ schema, modules, transactionLimits: true });
		const owner = t.withIdentity(OWNER);
		const realDiagram = await owner.mutation(api.diagrams.create, {
			title: "Real diagram",
			type: "mermaid",
			source: "graph TD",
		});
		await owner.mutation(api.testData.load, {});
		await bloat(t);

		const statuses = await untilDone(() => owner.mutation(api.testData.clear, {}));
		expect(statuses[0]).toBe("running");
		expect(statuses.at(-1)).toBe("done");

		const left = await t.run(async (ctx) => ({
			roadmaps: await ctx.db.query("roadmaps").collect(),
			diagrams: await ctx.db.query("diagrams").collect(),
			versions: await ctx.db.query("diagramVersions").collect(),
		}));
		expect(left.roadmaps).toEqual([]);
		expect(left.diagrams.map((d) => d._id)).toEqual([realDiagram]);
		expect(left.versions).toEqual([]);
	});

	test("multibyte content is measured in bytes, not characters", async () => {
		const t = convexTest({ schema, modules, transactionLimits: true });
		const owner = t.withIdentity(OWNER);
		await owner.mutation(api.testData.load, {});
		await bloat(t, "界");
		expect((await untilDone(() => owner.mutation(api.testData.clear, {}))).at(-1)).toBe("done");
		expect(await t.run((ctx) => ctx.db.query("diagramVersions").collect())).toEqual([]);
	});

	test("a finished load after an unfinished clear leaves one fresh set", async () => {
		const t = convexTest({ schema, modules, transactionLimits: true });
		const owner = t.withIdentity(OWNER);
		await owner.mutation(api.testData.load, {});
		await bloat(t);
		expect(await owner.mutation(api.testData.clear, {})).toEqual({ status: "running" });
		await untilDone(() => owner.mutation(api.testData.load, {}));
		const left = await t.run(async (ctx) => ({
			roadmaps: await ctx.db.query("roadmaps").collect(),
			diagrams: await ctx.db.query("diagrams").collect(),
		}));
		expect(left.roadmaps).toHaveLength(DEMO_ROADMAPS.length);
		expect(left.diagrams).toHaveLength(DEMO_DIAGRAMS.length);
		// Nothing was left behind to run later.
		expect(await t.run((ctx) => ctx.db.system.query("_scheduled_functions").collect())).toEqual([]);
	});

	test("load finishes in steps with exactly one set", async () => {
		const t = convexTest({ schema, modules, transactionLimits: true });
		const owner = t.withIdentity(OWNER);
		await owner.mutation(api.testData.load, {});
		await bloat(t);

		const statuses = await untilDone(() => owner.mutation(api.testData.load, {}));
		expect(statuses[0]).toBe("running");
		expect(statuses.at(-1)).toBe("done");

		const left = await t.run(async (ctx) => ({
			roadmaps: await ctx.db.query("roadmaps").collect(),
			diagrams: await ctx.db.query("diagrams").collect(),
			versions: await ctx.db.query("diagramVersions").collect(),
		}));
		expect(left.roadmaps).toHaveLength(DEMO_ROADMAPS.length);
		expect(left.diagrams).toHaveLength(DEMO_DIAGRAMS.length);
		expect(left.versions).toEqual([]);
	});
});
