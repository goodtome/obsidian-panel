import { Notice, Plugin, TFile, TFolder, normalizePath } from "obsidian";

import { PanelEmbed } from "./embed/PanelEmbed.tsx";
import { serializePanel } from "./format/io.ts";
import { createPanelFile, newNode } from "./format/schema.ts";
import type { PanelFile } from "./format/schema.ts";
import { t } from "./i18n.ts";
import { defaultProps } from "./model/registry.ts";
import { DEFAULT_SETTINGS } from "./settings.ts";
import type { PanelSettings } from "./settings.ts";
import { PanelSettingTab } from "./settingsTab.ts";
import { PANEL_EXTENSION, PANEL_VIEW_TYPE, PanelView } from "./view/PanelView.tsx";

// Registers the built-in component specs as a side effect of import.
import "./model/specs.ts";

export default class PanelPlugin extends Plugin {
	settings: PanelSettings = { ...DEFAULT_SETTINGS };

	async onload(): Promise<void> {
		await this.loadSettings();

		this.registerView(PANEL_VIEW_TYPE, (leaf) => new PanelView(leaf));
		this.registerExtensions([PANEL_EXTENSION], PANEL_VIEW_TYPE);

		this.addSettingTab(new PanelSettingTab(this.app, this));

		// The other way in: a panel drawn inside an ordinary note.
		this.registerMarkdownCodeBlockProcessor("panel", (source, el, ctx) => {
			ctx.addChild(new PanelEmbed(el, this.app, source, ctx.sourcePath));
		});

		// The command palette is disabled in this vault, so the ribbon icon and
		// the folder context menu are the entry points that actually get seen.
		this.addRibbonIcon("layout-dashboard", t("新建面板", "New panel"), () => void this.createPanel());
		this.addCommand({
			id: "new-panel",
			name: t("新建面板", "New panel"),
			callback: () => void this.createPanel(),
		});

		this.addCommand({
			id: "toggle-edit",
			name: t("切换编辑模式", "Toggle edit mode"),
			checkCallback: (checking) => {
				const view = this.app.workspace.getActiveViewOfType(PanelView);
				if (!view) return false;
				if (!checking) view.setEditable(!view.isEditable());
				return true;
			},
		});

		this.registerEvent(
			this.app.workspace.on("file-menu", (menu, file) => {
				if (!(file instanceof TFolder)) return;
				menu.addItem((item) =>
					item
						.setTitle(t("在此新建面板", "New panel here"))
						.setIcon("layout-dashboard")
						.onClick(() => void this.createPanel(file.path)),
				);
			}),
		);

		// Waiting for the layout keeps the startup panel from racing the restored
		// workspace, which would otherwise decide the active tab after us.
		this.app.workspace.onLayoutReady(() => void this.openStartupPanel());
	}

	/**
	 * Show the panel named in settings, if any.
	 *
	 * A tab already showing it, the usual case, since Obsidian restores the
	 * previous session, is revealed instead of opened again, so a restart does
	 * not accumulate one copy of the same panel per launch.
	 */
	private async openStartupPanel(): Promise<void> {
		const path = this.settings.startupPanel.trim();
		if (!path) return;

		const file = this.app.vault.getAbstractFileByPath(normalizePath(path));
		if (!(file instanceof TFile) || file.extension !== PANEL_EXTENSION) {
			new Notice(`${t("Panel：找不到启动面板", "Panel: could not find the startup panel")} ${path}`);
			return;
		}

		const open = this.app.workspace
			.getLeavesOfType(PANEL_VIEW_TYPE)
			.find((leaf) => (leaf.view as PanelView).file?.path === file.path);
		if (open) {
			this.app.workspace.revealLeaf(open);
			return;
		}

		await this.app.workspace.getLeaf(true).openFile(file);
	}

	async createPanel(folder?: string): Promise<void> {
		const dir = normalizePath(folder ?? this.settings.folder);
		await this.ensureFolder(dir);

		const path = this.uniquePath(dir, t("未命名面板", "Untitled panel"));
		const file = await this.app.vault.create(path, serializePanel(starterPanel()));
		await this.app.workspace.getLeaf(true).openFile(file);
	}

	/**
	 * Create a panel that shows several component types, so a new user can see
	 * what the plugin does without assembling one component at a time.
	 */
	async createExamplePanel(): Promise<void> {
		const dir = normalizePath(this.settings.folder);
		await this.ensureFolder(dir);

		const path = this.uniquePath(dir, t("示例面板", "Sample panel"));
		const file = await this.app.vault.create(path, serializePanel(examplePanel()));
		await this.app.workspace.getLeaf(true).openFile(file);
	}

	private async ensureFolder(path: string): Promise<void> {
		if (!path || this.app.vault.getAbstractFileByPath(path)) return;
		try {
			await this.app.vault.adapter.mkdir(path);
		} catch (error) {
			new Notice(`${t("Panel：无法创建文件夹", "Panel: could not create the folder")} ${path}`);
			throw error;
		}
	}

	private uniquePath(dir: string, base: string): string {
		const prefix = dir ? `${dir}/` : "";
		let candidate = normalizePath(`${prefix}${base}.${PANEL_EXTENSION}`);
		let suffix = 2;
		while (this.app.vault.getAbstractFileByPath(candidate)) {
			candidate = normalizePath(`${prefix}${base} ${suffix}.${PANEL_EXTENSION}`);
			suffix += 1;
		}
		return candidate;
	}

	async loadSettings(): Promise<void> {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}

/** A panel that explains itself, so the first one is not a blank page. */
function starterPanel(): PanelFile {
	const root = newNode("n1", "stack", {
		...defaultProps("stack"),
		title: t("新面板", "New panel"),
		card: true,
	});

	root.children = [
		newNode("n2", "markdown", {
			...defaultProps("markdown"),
			source: [
				t(
					"这个区域就是普通的 Markdown，`[[双链]]`、callout、Dataview 都能直接用。",
					"This area is plain Markdown. `[[wikilinks]]`, callouts and Dataview all work here.",
				),
				"",
				t(
					"- 悬浮在组件上，用工具条添加、复制、删除",
					"- Hover over a component to add, duplicate or delete it with the toolbar",
				),
				t("- 在左侧属性面板里改内容", "- Edit its content in the inspector on the left"),
			].join("\n"),
		}),
	];

	return createPanelFile(root);
}

/** A panel that shows a spread of component types. */
function examplePanel(): PanelFile {
	const root = newNode("n1", "stack", {
		...defaultProps("stack"),
		layout: "list",
		gap: 16,
		title: t("示例面板", "Sample panel"),
	});

	const row = newNode("n3", "stack", {
		...defaultProps("stack"),
		layout: "column",
		gap: 12,
	});
	row.children = [
		newNode("n4", "clock", {
			...defaultProps("clock"),
			dial: "roman",
			size: 180,
		}),
		newNode("n5", "count", {
			...defaultProps("count"),
			title: t("笔记总数", "Total notes"),
			source: "all",
			label: t("篇", "notes"),
		}),
		newNode("n6", "countdown", {
			...defaultProps("countdown"),
			title: t("距离年底", "Until the end of the year"),
			target: "endOfYear",
			mode: "down",
			unit: "day",
		}),
	];

	root.children = [
		newNode("n2", "markdown", {
			...defaultProps("markdown"),
			source: [
				t("## 欢迎使用 Panel", "## Welcome to Panel"),
				"",
				t(
					"这个面板展示了几种常用组件。点右上角的 **编辑** 进入编辑模式，就可以添加、移动和配置组件。",
					"This panel shows a few common components. Click **Edit** in the top right to add, move and configure components.",
				),
			].join("\n"),
		}),
		row,
		newNode("n7", "calendar", {
			...defaultProps("calendar"),
			title: t("日历", "Calendar"),
			maxWidth: 420,
		}),
		newNode("n8", "chart", {
			...defaultProps("chart"),
			title: t("按月统计", "Notes per month"),
			source: "all",
			groupBy: "month",
			chartType: "column",
			since: "startOfYear",
			until: "today",
		}),
		newNode("n9", "heatmap", {
			...defaultProps("heatmap"),
			title: t("最近半年", "Last six months"),
			source: "all",
			days: "182",
		}),
		newNode("n10", "todo", {
			...defaultProps("todo"),
			title: t("今天的待办", "Today's tasks"),
			source: "today",
			showDone: false,
			limit: 10,
		}),
	];

	return createPanelFile(root);
}
