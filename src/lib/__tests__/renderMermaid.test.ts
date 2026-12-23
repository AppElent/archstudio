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
	const { svg, warning } = await renderMermaid("test", source);
	expect(warning).toBeNull();
	const labels = new Map([
		["flowchart", "Database"],
		["sequenceDiagram", "Onboarding"],
		["erDiagram", "MILESTONES"],
		["gantt", "Release Timeline"],
		["classDiagram", "Roadmap"],
		["stateDiagram-v2", "Published"],
	]);
	expect(svg).toContain(labels.get(source.split(/\s/)[0]));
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

it.each([
	["icons", "flowchart TD\nA[fa:fa-user] --> B"],
	["math", 'flowchart TD\nA["$$x^2$$"] --> B'],
	["HTML", `flowchart TD\nA["<img src='image.png'>"] --> B`],
	["custom styling", "---\nconfig:\n  look: neo\n---\nflowchart TD\nA-->B"],
	["ELK layout", "---\nconfig:\n  layout: elk\n---\nflowchart TD\nA-->B"],
	[
		"legacy layout",
		'%%{init: {"flowchart": {"defaultRenderer": "elk"}}}%%\nflowchart TD\nA-->B',
	],
])("warns when the preview omits %s", async (label, source) => {
	const { warning } = await renderMermaid("test", source);
	expect(warning).toContain(label);
});

it("keeps the renderer strict even with user-supplied settings", async () => {
	const { svg } = await renderMermaid(
		"test",
		`---
config:
  securityLevel: loose
---
flowchart TD
A["<img src='image.png'>"] --> B`,
	);
	expect(svg).not.toContain("<img");
	expect(svg).not.toContain("<foreignObject");
});
