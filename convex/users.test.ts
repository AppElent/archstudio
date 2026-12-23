import { convexTest } from "convex-test";
import { afterEach, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";

const modules = import.meta.glob("./**/*.ts");

afterEach(() => {
	vi.useRealTimers();
});

test("chat reservations require sign-in and only count against the caller", async () => {
	const t = convexTest(schema, modules);
	await expect(t.mutation(api.users.reserveChat, {})).rejects.toThrow("Not authenticated");
	const first = t.withIdentity({ subject: "first" });
	const results = await Promise.all(
		Array.from({ length: 12 }, () => first.mutation(api.users.reserveChat, {})),
	);
	expect(results.filter(Boolean)).toHaveLength(10);
	expect(await first.mutation(api.users.reserveChat, {})).toBe(false);
	const other = t.withIdentity({ subject: "other" });
	expect(await other.mutation(api.users.reserveChat, {})).toBe(true);
});

test("midnight UTC replaces the previous counter without accumulating history", async () => {
	vi.useFakeTimers({ toFake: ["Date"] });
	vi.setSystemTime(new Date("2026-12-23T23:59:59Z"));
	const t = convexTest(schema, modules);
	const user = t.withIdentity({ subject: "alice" });
	for (let n = 0; n < 10; n++) expect(await user.mutation(api.users.reserveChat, {})).toBe(true);
	expect(await user.mutation(api.users.reserveChat, {})).toBe(false);
	vi.setSystemTime(new Date("2026-12-24T00:00:00Z"));
	expect(await user.mutation(api.users.reserveChat, {})).toBe(true);
	const rows = await t.run((ctx) => ctx.db.query("aiUsage").collect());
	expect(rows).toMatchObject([{ userId: "alice", requests: 1 }]);
});
