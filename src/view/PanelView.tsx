import { TextFileView } from "obsidian";
import type { WorkspaceLeaf } from "obsidian";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";

import { parsePanelSafe, serializePanel } from "../format/io.ts";
import { createPanelFile, newNode } from "../format/schema.ts";
import type { PanelFile } from "../format/schema.ts";
import {
	EMPTY_HISTORY,
	canRedo,
	canUndo,
	record,
	redo,
	undo,
} from "../model/history.ts";
import type { History, Step } from "../model/history.ts";
import { Coalescer } from "../model/refresh.ts";
import { duplicateNodeAction, removeNodeAction } from "../editor/actions.ts";
import { renderNode } from "./Canvas.tsx";
import { PanelShell } from "./PanelShell.tsx";
import { REPAINT_DELAY_MS, watchVault, windowScheduler } from "./refresh.ts";
import { RenderContext } from "./RenderContext.ts";
import type { RenderContextValue } from "./RenderContext.ts";

export const PANEL_VIEW_TYPE = "panel-view";
export { PANEL_EXTENSION } from "../format/schema.ts";

/**
 * A form control, or anything being typed into.
 *
 * While one of these has focus the keyboard belongs to it. Its own undo, its
 * own Delete and its own Escape are what fire, so none of the panel shortcuts may.
 */
function isFormControl(target: EventTarget | null): boolean {
	if (target instanceof HTMLInputElement) return true;
	if (target instanceof HTMLTextAreaElement) return true;
	if (target instanceof HTMLSelectElement) return true;
	return target instanceof HTMLElement && target.isContentEditable;
}

/**
 * The tab a `.panel` file opens in.
 *
 * Extending `TextFileView` rather than `ItemView` buys the whole file lifecycle
 * for free. Open, external change, save, the dirty dot, one view instance per
 * path, all come with it, so this class only has to answer one question: what does the panel
 * look like right now?
 *
 * `data` stays the source of truth for saving, exactly as `TextFileView`
 * expects, and `panel` is the parsed view of it. Every edit goes through
 * `apply`, which moves the tree, the file text and the screen together.
 */
export class PanelView extends TextFileView {
	private panel: PanelFile | null = null;
	private parseError: string | null = null;
	private warnings: string[] = [];
	private reactRoot: Root | null = null;
	private selectedId: string | null = null;
	private editable = false;
	private history: History = EMPTY_HISTORY;

	/**
	 * A repaint owed to the vault changing underneath the panel.
	 *
	 * A panel draws the vault, so a note created in another pane makes what is
	 * on screen wrong, and the file lifecycle this view is built on says
	 * nothing about it, because that only ever reports on *this* file. See
	 * `watchVault` for which events count and why.
	 */
	private readonly repaint: Coalescer;

	/** Rendered only when the file failed to parse, in which case nothing reads it. */
	private readonly placeholder = createPanelFile(newNode("n1", "stack"));

	constructor(leaf: WorkspaceLeaf) {
		super(leaf);
		this.contentEl.addClass("panel-view");
		this.registerDomEvent(this.contentEl, "keydown", (event) => this.onKeyDown(event));

		this.repaint = new Coalescer(REPAINT_DELAY_MS, () => this.paint(), windowScheduler);
		watchVault(this, this.app, () => this.repaint.schedule());
		// A repaint that lands after the view is gone would paint into a
		// detached element, so the timer goes with the view.
		this.register(() => this.repaint.cancel());
	}

	getViewType(): string {
		return PANEL_VIEW_TYPE;
	}

	getIcon(): string {
		return "layout-dashboard";
	}

	getDisplayText(): string {
		return this.file?.basename ?? "Panel";
	}

	getViewData(): string {
		return this.data;
	}

	setViewData(data: string, clear: boolean): void {
		// Text that did not come from this view, a sync, an edit in another app,
		// is not something this view can undo into: its steps describe a file that
		// is no longer the one on disk. Our own saves come back identical and
		// leave the history alone, which is why this compares rather than resets.
		if (data !== this.data) this.history = EMPTY_HISTORY;
		this.data = data;
		if (clear) this.selectedId = null;
		this.readFromData();
		this.paint();
	}

	clear(): void {
		this.data = "";
		this.panel = null;
		this.parseError = null;
		this.warnings = [];
		this.selectedId = null;
		this.history = EMPTY_HISTORY;
		this.reactRoot?.unmount();
		this.reactRoot = null;
		this.contentEl.empty();
	}

	async onClose(): Promise<void> {
		this.reactRoot?.unmount();
		this.reactRoot = null;
	}

	isEditable(): boolean {
		return this.editable;
	}

	setEditable(value: boolean): void {
		if (this.editable === value) return;
		this.endRun();
		this.editable = value;
		// A selection only means something while the inspector is on screen.
		if (!value) this.selectedId = null;
		this.paint();
	}

	/**
	 * End the current continuous-edit run.
	 *
	 * Called from anything that is not more of the same edit. Without it, typing
	 * in one field, selecting another node and coming back to type again would
	 * merge into a single step, and one undo would take back both runs, which
	 * is not what the second Cmd+Z-shaped gesture in the user's head meant.
	 */
	private endRun(): void {
		if (this.history.run === null) return;
		this.history = { ...this.history, run: null };
	}

	private readFromData(): void {
		const parsed = parsePanelSafe(this.data);
		if (parsed.ok) {
			this.panel = parsed.result.file;
			this.warnings = parsed.result.warnings;
			this.parseError = null;
			return;
		}
		this.panel = null;
		this.warnings = [];
		this.parseError = parsed.error;
	}

	canUndo(): boolean {
		return canUndo(this.history);
	}

	canRedo(): boolean {
		return canRedo(this.history);
	}

	undo(): void {
		if (!this.panel) return;
		const walked = undo(this.history, this.currentStep());
		if (walked) this.land(walked);
	}

	redo(): void {
		if (!this.panel) return;
		const walked = redo(this.history, this.currentStep());
		if (walked) this.land(walked);
	}

	private land(walked: { history: History; step: Step }): void {
		this.history = walked.history;
		// The step carries the selection it was made with, so undoing a delete
		// puts you back on the node you deleted rather than on nothing.
		this.selectedId = walked.step.selectedId;
		this.write(walked.step.file);
	}

	private currentStep(): Step {
		return { file: this.panel ?? this.placeholder, selectedId: this.selectedId };
	}

	/** The single write path: tree, file text and screen move together. */
	private apply(next: PanelFile, run: string | null = null): void {
		if (this.panel) this.history = record(this.history, this.currentStep(), run);
		this.write(next);
	}

	/** Move the panel without touching the history; undo and redo land here too. */
	private write(next: PanelFile): void {
		this.panel = next;
		this.data = serializePanel(next);
		this.requestSave();
		this.paint();
	}

	/**
	 * The editor's keyboard: undo, redo, delete, duplicate, deselect.
	 *
	 * Nothing fires while a form control has focus. Its undo stack, its Delete
	 * and its Escape are about the characters you are typing, a different
	 * question from the panel's. Keys with no modifier are the tree gestures
	 * every editor has: Delete removes the selected node, Escape drops the
	 * selection. Duplicate is Ctrl/Cmd+Shift+D rather than the more obvious
	 * Ctrl/Cmd+D, which Obsidian already binds globally, a key the app has
	 * claimed never reaches this handler at all.
	 */
	private onKeyDown(event: KeyboardEvent): void {
		if (!this.editable) return;
		if (isFormControl(event.target)) return;

		const mod = event.metaKey || event.ctrlKey;

		if (mod && !event.altKey && event.key.toLowerCase() === "z") {
			event.preventDefault();
			event.stopPropagation();
			if (event.shiftKey) this.redo();
			else this.undo();
			return;
		}

		const id = this.selectedId;
		if (event.key === "Escape") {
			if (!id) return;
			event.preventDefault();
			event.stopPropagation();
			this.selectNode(null);
			return;
		}

		if (!id) return;

		if ((event.key === "Delete" || event.key === "Backspace") && !mod && !event.altKey) {
			event.preventDefault();
			event.stopPropagation();
			removeNodeAction(this.contextValue(), id);
			return;
		}

		if (mod && !event.altKey && event.shiftKey && event.key.toLowerCase() === "d") {
			event.preventDefault();
			event.stopPropagation();
			duplicateNodeAction(this.contextValue(), id);
		}
	}

	/** The only way the selection changes, so every path ends in one repaint. */
	private selectNode(id: string | null): void {
		if (this.selectedId === id) return;
		this.endRun();
		this.selectedId = id;
		this.paint();
	}

	private paint(): void {
		if (!this.reactRoot) {
			this.contentEl.empty();
			this.reactRoot = createRoot(this.contentEl);
		}

		this.reactRoot.render(
			<RenderContext.Provider value={this.contextValue()}>
				<PanelShell
					editable={this.editable}
					onToggleEdit={() => this.setEditable(!this.editable)}
					canUndo={this.canUndo()}
					canRedo={this.canRedo()}
					onUndo={() => this.undo()}
					onRedo={() => this.redo()}
					error={this.parseError}
					raw={this.data}
					warnings={this.warnings}
				/>
			</RenderContext.Provider>,
		);
	}

	private contextValue(): RenderContextValue {
		return {
			app: this.app,
			sourcePath: this.file?.path ?? "",
			file: this.panel ?? this.placeholder,
			editable: this.editable,
			interactive: !this.editable,
			selectedId: this.selectedId,
			select: (id) => this.selectNode(id),
			apply: (next, run) => this.apply(next, run ?? null),
			render: renderNode,
			panelChain: this.file ? [this.file.path] : [],
		};
	}
}
