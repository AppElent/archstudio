import assert from "node:assert/strict";
import { test } from "node:test";
import { checkContinuity, ownership } from "./account-continuity.mjs";

function fixture() {
	const before = Object.fromEntries(
		Object.entries(ownership).map(([name, field]) => [
			name,
			[{ _id: name, [field]: "user_old" }],
		]),
	);
	before.diagrams.push({ _id: "demo", userId: "fixture:archstudio:demo" });

	Object.assign(before.aiUsage[0], { day: 12, requests: 3 });
	Object.assign(before.roadmaps[0], {
		archived: true,
		visibility: "link",
		codeAlias: "code_1",
	});
	for (const diagram of before.diagrams)
		Object.assign(diagram, { archived: false, visibility: "private" });
	for (const table of [
		"fields",
		"lanes",
		"items",
		"milestones",
		"dependencies",
		"roadmapVersions",
	])
		before[table][0].roadmapId = "roadmaps";
	before.diagramVersions[0].diagramId = "diagrams";
	before.items[0].laneId = "lanes";
	before.items.push({ ...before.items[0], _id: "next" });
	Object.assign(before.dependencies[0], {
		predecessorId: "items",
		successorId: "next",
	});
	const after = structuredClone(before);
	for (const [table, field] of Object.entries(ownership)) {
		for (const row of after[table])
			if (row[field] === "user_old") row[field] = "user_new";
	}
	return { before, after, verifiedPairs: [["user_old", "user_new"]] };
}
test("a complete one-to-one rehearsal preserves every table, membership and reserved identity", () => {
	const data = fixture();
	assert.equal(checkContinuity(data).subjects, 1);
	assert.equal(
		checkContinuity({
			...data,
			after: data.before,
			verifiedPairs: [["user_old", "user_old"]],
		}).subjects,
		1,
	);
});
test("rejects missing mappings, ambiguous destinations, chains and reserved identities", () => {
	for (const pairs of [
		[],
		[
			["user_old", "user_new"],
			["user_other", "user_new"],
		],
		[
			["user_old", "user_new"],
			["user_old", "user_next"],
		],
		[
			["user_old", "user_new"],
			["user_new", "user_next"],
		],
		[["user_old", "deleted-account"]],
	]) {
		assert.throws(() =>
			checkContinuity({ ...fixture(), verifiedPairs: pairs }),
		);
	}
});
test("rejects missing tables, lost, duplicate or altered rows and permission changes", () => {
	for (const mutate of [
		(data) => delete data.after.roadmaps,
		(data) => data.after.roadmaps.pop(),
		(data) => data.after.roadmaps.push(data.after.roadmaps[0]),
		(data) => (data.after.roadmaps[0]._id = "replaced"),
		(data) => (data.after.roadmaps[0][ownership.roadmaps] = "user_other"),
		(data) => (data.after.diagrams[1].userId = "user_new"),
		(data) => (data.after.items[0].roadmapId = "different"),
	]) {
		const data = fixture();
		mutate(data);
		assert.throws(() => checkContinuity(data));
	}
});

test("stops on omissions, missing links and unchecked codes even when both projections agree", () => {
	for (const mutate of [
		(rows) => {
			for (const key of Object.keys(rows)) rows[key] = [];
		},

		(rows) => delete rows.roadmaps[0].codeAlias,
		(rows) => delete rows.aiUsage[0].requests,
		(rows) => (rows.lanes[0].roadmapId = "missing"),
		(rows) => (rows.items[0].laneId = "missing"),
		(rows) => (rows.dependencies[0].successorId = "missing"),
	]) {
		const data = fixture();
		mutate(data.before);
		mutate(data.after);
		assert.throws(() => checkContinuity(data));
	}
	const empty = Object.fromEntries(
		Object.keys(ownership).map((key) => [key, []]),
	);
	assert.throws(() =>
		checkContinuity({ before: empty, after: empty, verifiedPairs: [] }),
	);
});
