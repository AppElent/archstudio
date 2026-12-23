import { isDeepStrictEqual } from "node:util";

// Only handle projections from the isolated rehearsal. Never request a
// credential, connect to a backend, print an identifier or apply a mapping.
export const ownership = {
	aiUsage: "userId",
	roadmaps: "userId",
	fields: "userId",
	lanes: "userId",
	items: "userId",
	milestones: "userId",
	dependencies: "userId",
	roadmapVersions: "userId",
	diagrams: "userId",
	diagramVersions: "userId",
};

function requireValid(value) {
	if (!value) throw new Error("Account continuity check failed");
}
function subjectId(value) {
	requireValid(typeof value === "string" && /^user_[a-zA-Z0-9]+$/.test(value));
	return value;
}
function index(rows) {
	requireValid(Array.isArray(rows));
	const result = new Map();
	for (const row of rows) {
		requireValid(
			typeof row._id === "string" && row._id.length > 0 && !result.has(row._id),
		);
		result.set(row._id, row);
	}
	return result;
}

export function checkContinuity({ before, after, verifiedPairs }) {
	const mapping = new Map();
	const targets = new Set();
	requireValid(Array.isArray(verifiedPairs));
	for (const pair of verifiedPairs) {
		requireValid(Array.isArray(pair) && pair.length === 2);
		const [from, to] = pair.map(subjectId);
		requireValid(!mapping.has(from) && !targets.has(to));
		mapping.set(from, to);
		targets.add(to);
	}
	// Reject chains, swaps and mappings onto another existing subject.
	for (const [from, to] of mapping)
		requireValid(from === to || !mapping.has(to));
	const tables = Object.keys(ownership).sort();
	for (const snapshot of [before, after]) {
		requireValid(isDeepStrictEqual(Object.keys(snapshot).sort(), tables));
	}
	let checked = 0;
	const seen = new Set();
	for (const [table, field] of Object.entries(ownership)) {
		const source = index(before[table]);
		const result = index(after[table]);
		requireValid(source.size === result.size);
		for (const [id, row] of source) {
			const from = row[field];
			let to = from;
			if (!(from === "fixture:archstudio:demo")) {
				subjectId(from);
				requireValid(mapping.has(from));
				seen.add(from);
				to = mapping.get(from);
			}
			requireValid(isDeepStrictEqual(result.get(id), { ...row, [field]: to }));
			checked++;
		}
	}
	requireValid(checked > 0 && seen.size === mapping.size);
	const codes = new Set();
	function uniqueCode(row) {
		requireValid(
			typeof row.codeAlias === "string" &&
				/^code_[a-zA-Z0-9]+$/.test(row.codeAlias),
		);
		requireValid(!codes.has(row.codeAlias));
		codes.add(row.codeAlias);
	}
	for (const table of tables)
		for (const row of after[table]) {
			requireValid(!("token" in row) && !("shareToken" in row));
		}

	for (const doc of [...after.roadmaps, ...after.diagrams]) {
		requireValid(typeof doc.archived === "boolean");
		if (doc.visibility === "link") uniqueCode(doc);
		else requireValid(doc.visibility === "private" && !("codeAlias" in doc));
	}
	const budgets = new Set();
	for (const entry of after.aiUsage) {
		requireValid(
			!budgets.has(entry.userId) &&
				Number.isSafeInteger(entry.day) &&
				Number.isSafeInteger(entry.requests) &&
				entry.requests >= 0,
		);
		budgets.add(entry.userId);
	}
	const roadmaps = index(after.roadmaps);
	const diagrams = index(after.diagrams);
	const lanes = index(after.lanes);
	const items = index(after.items);
	for (const table of [
		"fields",
		"lanes",
		"items",
		"milestones",
		"dependencies",
		"roadmapVersions",
	]) {
		for (const row of after[table]) {
			requireValid(roadmaps.get(row.roadmapId)?.userId === row.userId);
		}
	}
	for (const row of after.diagramVersions)
		requireValid(diagrams.get(row.diagramId)?.userId === row.userId);
	for (const row of after.items)
		requireValid(lanes.get(row.laneId)?.roadmapId === row.roadmapId);
	for (const row of after.dependencies) {
		for (const endpoint of [row.predecessorId, row.successorId])
			requireValid(items.get(endpoint)?.roadmapId === row.roadmapId);
	}
	return { checked, subjects: seen.size };
}
