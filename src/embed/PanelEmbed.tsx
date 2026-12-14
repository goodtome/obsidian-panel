import { MarkdownRenderChild, TFile } from "obsidian";
import type { App } from "obsidian";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";

import { parsePanelSafe, serializePanel } from "../format/io.ts";
import type { PanelFile } from "../format/schema.ts";
import { t } from "../i18n.ts";
import { Coalescer } from "../model/refresh.ts";
import { Canvas, renderNode } from "../view/Canvas.tsx";
import { REPAINT_DELAY_MS, watchVault, windowScheduler } from "../view/refresh.ts";
import { RenderContext } from "../view/RenderContext.ts";
import { resolvePanelFile } from "./resolvePanel.ts";

/**
 * A panel drawn inside a note, from a ```` ```panel ```` block.
 *
 * This is the discovery path for a vault whose command palette is off, and the
 * way to put a panel on a note that is not itself a `.panel` file.
 *
 * The embed is read-only: it draws the panel's canvas without the mode bar or
 * the inspector. It follows the file on disk, so editing the panel in its own
 * tab updates every note that embeds it.
 */export class PanelEmbed extends MarkdownRenderChild {
	private readonly app: App;
	private readonly raw: string;
	private readonly notePath: string;
	private readonly root: Root;

	private target: TFile | null;
	private panel: PanelFile | null = null;
	private error: string | null = null;
	/** Set on unload; every async continuation and repaint checks it first. */
	private destroyed = false;

	/**
	 * A repaint owed to the vault changing underneath the panel.
	 *
	 * An embed draws the same data nodes a panel tab does, so it goes stale the
	 * same way, and it is the worse of the two, because an embed is not the
	 * only thing in its view: nothing about the note it sits in would ever
	 * notice a folder gaining a note. See `watchVault` for which events count.
	 */
	private readonly repaint: Coalescer;

	constructor(containerEl: HTMLElement, app: App, raw: string, notePath: string) {
		super(containerEl);
		this.app = app;
		this.raw = raw;
		this.notePath = notePath;
		containerEl.addClass("panel-embed");
		this.root = createRoot(containerEl);
		this.target = resolvePanelFile(app, raw, notePath);
		this.repaint = new Coalescer(REPAINT_DELAY_MS, () => this.refresh(), windowScheduler);
	}

	onload(): void {
		// One cleanup for the whole embed, and the flag first: a `cachedRead`
		// still in flight when the note closes would otherwise call `root.render`
		// on an unmounted root (React throws for that), and a queued repaint
		// would paint into a detached element.
		this.register(() => {
			this.destroyed = true;
			this.repaint.cancel();
			this.root.unmount();
		});

		this.registerEvent(
			this.app.vault.on("modify", (file) => {
				if (file.path === this.target?.path) void this.reload();
			}),
		);
		// A rename or a delete leaves the resolved file pointing at nothing, so
		// the target is looked up again rather than only re-read.
		const reResolve = (file: { path: string }) => {
			if (file.path !== this.target?.path) return;
			this.target = resolvePanelFile(this.app, this.raw, this.notePath);
			void this.reload();
		};
		this.registerEvent(this.app.vault.on("rename", reResolve));
		this.registerEvent(this.app.vault.on("delete", reResolve));

		// Redrawing is enough for these: the panel file itself has not changed,
		// so the parsed tree on hand is still the right one, only the vault it
		// reads has moved. The one exception is a link that resolved to nothing
		// when the embed was drawn: a later event may be the panel being created,
		// and then there is a target to read.
		watchVault(this, this.app, () => this.repaint.schedule());

		void this.reload();
	}

	/** A repaint owed to the vault: find the panel if it was missing, then draw. */
	private refresh(): void {
		if (this.destroyed) return;
		if (this.target) {
			this.draw();
			return;
		}
		const resolved = resolvePanelFile(this.app, this.raw, this.notePath);
		if (resolved) {
			this.target = resolved;
			void this.reload();
			return;
		}
		// Still nothing to read. A file deleted between two events, or a link
		// that really does not resolve. `draw` says so rather than going blank.
		this.draw();
	}

	/** Read the panel from disk and draw it. */
	private async reload(): Promise<void> {
		const target = this.target;
		if (!target) {
			this.panel = null;
			this.error = null;
			this.draw();
			return;
		}

		try {
			const text = await this.app.vault.cachedRead(target);
			// A rename or delete may have landed while the read was in flight;
			// what came back describes a file this embed no longer points at.
			if (this.destroyed || this.target !== target) return;
			const parsed = parsePanelSafe(text);
			if (parsed.ok) {
				this.panel = parsed.result.file;
				this.error = null;
			} else {
				this.panel = null;
				this.error = parsed.error;
			}
		} catch (reason) {
			// The file was deleted or moved between resolving and reading. Say so
			// instead of leaving an unhandled rejection in the console.
			if (this.destroyed || this.target !== target) return;
			this.panel = null;
			this.error = String(reason);
		}
		this.draw();
	}

	private draw(): void {
		if (this.destroyed) return;
		const target = this.target;
		if (!target) {
			this.root.render(
				<div className="panel-embed__note">
					{t("找不到面板", "Panel not found")}{" "}
					<code>{this.raw.trim() || t("(空)", "(empty)")}</code>
				</div>,
			);
			return;
		}

		if (!this.panel) {
			this.root.render(
				<div className="panel-embed__note">
					{this.error
						? `${target.basename} ${t("无法解析：", "could not be parsed: ")}${this.error}`
						: t("正在读取…", "Loading...")}
				</div>,
			);
			return;
		}

		const file = this.panel;
		const app = this.app;
		// Links inside the panel's markdown resolve against the panel file, not
		// against the note embedding it: the same panel must look the same in
		// every note it appears in.
		const sourcePath = target.path;

		this.root.render(
			<RenderContext.Provider
				value={{
					app,
					sourcePath,
					file,
					editable: false,
					interactive: true,
					selectedId: null,
					select: () => undefined,
					apply: (next) => {
						// An embed has no editor chrome, so nothing calls this today.
						// It writes through rather than dropping the change, so a
						// later inline-edit path cannot silently lose an edit.
						void app.vault.process(target, () => serializePanel(next));
					},
					render: renderNode,
					panelChain: [target.path],
				}}
			>
				<div className="panel-embed__body">
					<Canvas />
				</div>
			</RenderContext.Provider>,
		);
	}
}

