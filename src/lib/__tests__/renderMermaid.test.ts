import { DEMO_DIAGRAMS } from "@convex/lib/seed/diagrams";
import { expect, it } from "vitest";
import { renderMermaid } from "@/lib/renderMermaid";

const samples = [
	...DEMO_DIAGRAMS.filter((doc) => doc.type === "mermaid" && doc.source),
	{ title: "Class", source: "classDiagram\nRoadmap --> Lane" },
	{
		title: "State",
		source: "stateDiagram-v2\n[*] --> Draft\nDraft --> Published",
	},
];

it.each(samples)("renders $title as SVG", async ({ source }) => {
	const svg = await renderMermaid("test", source);
	expect(svg).toContain("<svg");
	expect(svg).toContain("viewBox=");
	expect(svg).toContain("<text");
});

it("reports the original line and column without returning an error image", async () => {
	await expect(renderMermaid("test", "flowchart TD\nA[bad")).rejects.toThrow(
		/Line 2, column 2: .*label/i,
	);
	await expect(renderMermaid("test", "notADiagram\nA-->B")).rejects.toThrow(
		/Unsupported diagram type/,
	);
});
