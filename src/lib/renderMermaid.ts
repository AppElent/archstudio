import mermaid, { MermaidError } from "mermaid";

// Lazy-loaded by both the editor and shared view. Configure once, before rendering.
mermaid.initialize({
	startOnLoad: false,
	securityLevel: "strict",
	theme: "neutral",
});

const features = new Map([
	["MATH_NOT_RENDERED", "math"],
	["ICON_NOT_RENDERED", "icons"],
	["HTML_NOT_RENDERED", "HTML"],
	["LOOK_REMOVED", "custom styling"],
	["ELK_NOT_INSTALLED", "ELK layout"],
]);

export async function renderMermaid(id: string, source: string) {
	try {
		const { svg, warnings } = await mermaid.render(id, source);
		const unavailable = new Set(
			warnings.flatMap(({ code, path }) =>
				code === "CONFIG_UNKNOWN_KEY" && path === "flowchart.defaultRenderer"
					? "legacy layout"
					: (features.get(code) ?? []),
			),
		);
		return {
			svg,
			warning: unavailable.size
				? `Preview omits ${[...unavailable].join(", ")}. The diagram source is unchanged.`
				: null,
		};
	} catch (error) {
		if (!(error instanceof MermaidError)) throw error;
		const detail =
			error.code === "UNSUPPORTED_DIAGRAM"
				? "Unsupported diagram type. Check the first line."
				: error.shortMessage;
		throw new Error(`Line ${error.line}, column ${error.column}: ${detail}`, {
			cause: error,
		});
	}
}
