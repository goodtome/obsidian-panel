import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import type { App } from "obsidian";

import type { PanelFile, PanelNode } from "../format/schema.ts";

/**
 * Everything a node renderer needs that is not its own props.
 *
 * Passed down as one object so adding a capability later, an edit-mode flag, a
 * "reveal in file" action, does not change every renderer's signature.
 */
export interface RenderContextValue {
	app: App;
	/** Path of the `.panel` file, used to resolve links inside markdown. */
	sourcePath: string;
	/** The panel as it currently stands, edits included. */
	file: PanelFile;
	/** True while the view is in edit mode; see `NodeFrame`. */
	editable: boolean;
	/**
	 * Whether a click may *do* something: open a note, run an action, write.
	 *
	 * Almost always the opposite of `editable`, and kept apart from it for the
	 * one case where they differ: a reference node draws another panel with
	 * `editable: false` (no selection frames inside it) but must stay inert
	 * while the *outer* panel is being edited, or a click meant to select the
	 * reference would submit a form that lives inside it.
	 */
	interactive: boolean;
	/** Currently selected node id, or `null`. */
	selectedId: string | null;
	select(id: string | null): void;
	/**
	 * Replace the panel and write it back to disk.
	 *
	 * `run` names a continuous edit so a run of them collapses into one undo
	 * step. Typing a word is not one undo per letter. Leave it off for anything
	 * discrete, including a second click on the same control: those are separate
	 * steps, and merging them would make undo skip a gesture.
	 */
	apply(next: PanelFile, run?: string): void;
	/**
	 * The panel files being drawn, outermost first, ending with the one this
	 * context belongs to.
	 *
	 * A reference node embeds another panel, which may embed another, which may
	 * come back to the first one. Checking a target against this chain is what
	 * turns that into a message instead of a stack overflow.
	 */
	panelChain: readonly string[];
	/**
	 * Renders one child node, looked up by type.
	 *
	 * Supplied by `Canvas` rather than imported, so container renderers never
	 * have to import the renderer map that imports them.
	 */
	render(node: PanelNode): ReactNode;
}

export const RenderContext = createContext<RenderContextValue | null>(null);

export function useRenderContext(): RenderContextValue {
	const value = useContext(RenderContext);
	if (!value) throw new Error("Panel: a node was rendered outside of a panel view");
	return value;
}
