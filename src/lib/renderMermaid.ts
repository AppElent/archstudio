import mermaid, { MermaidError } from "mermaid";

// Lazy-loaded by both the editor and shared view. Configure once, before rendering.
mermaid.initialize({
	startOnLoad: false,
	securityLevel: "strict",
	theme: "neutral",
});

export async function renderMermaid(id: string, source: string) {
	try {
		const { svg } = await mermaid.render(id, source);
		return svg;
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
