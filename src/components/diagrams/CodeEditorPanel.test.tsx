// @vitest-environment jsdom
import { EditorView } from "@codemirror/view";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CodeEditorPanel } from "./CodeEditorPanel";

afterEach(cleanup);

it("does not feed incoming source back into autosave", () => {
	const change = vi.fn();
	const editor = (value: string) => (
		<CodeEditorPanel value={value} language="mermaid" onChange={change} />
	);
	const { container, rerender } = render(editor("First"));
	rerender(editor("Remote"));
	const element = container.querySelector<HTMLElement>(".cm-editor");
	if (!element) throw new Error("Missing editor");
	const view = EditorView.findFromDOM(element);
	if (!view) throw new Error("Missing view");
	expect(view.state.doc.toString()).toBe("Remote");
	expect(change).not.toHaveBeenCalled();
	view.dispatch({ changes: { from: 6, insert: " edit" } });
	expect(change).toHaveBeenCalledExactlyOnceWith("Remote edit");
});
