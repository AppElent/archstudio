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
	requireValid(seen.size === mapping.size);

	return { checked, subjects: seen.size };
}
