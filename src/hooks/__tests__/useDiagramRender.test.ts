// @vitest-environment jsdom
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { useDiagramRender } from "../useDiagramRender";

afterEach(cleanup);

it("retains the last good diagram while a draft is invalid", async () => {
	const { result, rerender } = renderHook(
		(source: string) => useDiagramRender("mermaid", source),
		{ initialProps: "flowchart TD\nA --> B" },
	);
	await waitFor(() => expect(result.current.svg).toContain("<svg"), {
		timeout: 5000,
	});
	const saved = result.current.svg;
	rerender("flowchart TD\nA[bad");
	await waitFor(() => expect(result.current.error).toMatch(/Line 2/), {
		timeout: 3000,
	});
	expect(result.current.svg).toBe(saved);
	rerender("");
	expect(result.current).toMatchObject({
		svg: null,
		error: null,
		rendering: false,
	});
});
