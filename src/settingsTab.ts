import { PluginSettingTab, Setting } from "obsidian";
import type { App, TFile } from "obsidian";

import { t } from "./i18n.ts";
import type PanelPlugin from "./main.ts";
import { PANEL_EXTENSION } from "./view/PanelView.tsx";

/** Plugins Panel hands work to when they are there, and does without when they are not. */
const COMPANIONS = [
	{
		id: "templater-obsidian",
		name: "Templater",
		reason: t(
			"日历、打卡、表单和新建按钮填了模板时，靠它来套模板。没有它也能用，只是会建一个空文件。",
			"Used to apply templates for the calendar, check-in, form and new-note components. Panel still works without it, but those components create a blank file.",
		),
	},
] as const;

type PluginState = "enabled" | "installed" | "missing";

function stateLabel(state: PluginState): string {
	switch (state) {
		case "enabled":
			return t("当前状态：已启用。", "Status: enabled.");
		case "installed":
			return t("当前状态：已安装，但没有启用。", "Status: installed, but not enabled.");
		default:
			return t("当前状态：未安装。", "Status: not installed.");
	}
}

/**
 * Whether another plugin is installed and switched on.
 *
 * `app.plugins` is not in Obsidian's public typings, so the shape is declared
 * here, narrowly, and every field is treated as possibly absent.
 */
function pluginState(app: App, id: string): PluginState {
	const host = app as unknown as {
		plugins?: {
			manifests?: Record<string, unknown>;
			enabledPlugins?: Set<string>;
			plugins?: Record<string, unknown>;
		};
	};
	const plugins = host.plugins;
	if (plugins?.enabledPlugins?.has(id) || plugins?.plugins?.[id]) return "enabled";
	if (plugins?.manifests?.[id]) return "installed";
	return "missing";
}

/**
 * Open a plugin's page in the community plugin browser.
 *
 * Panel never installs anything itself. Obsidian's guidelines leave that
 * choice to the user, and this page is one click away from making it.
 */
function showPluginPage(id: string): void {
	window.open(`obsidian://show-plugin?id=${encodeURIComponent(id)}`);
}

/**
 * The plugin's settings page.
 *
 * Deliberately two settings: everything else about a panel is stored in the
 * panel file itself, where it can be diffed and hand-edited, rather than split
 * between the file and a plugin-wide preference. Below them sits a list of the
 * plugins Panel works with, so a missing one is found here, not by surprise.
 */
export class PanelSettingTab extends PluginSettingTab {
	/** Narrowed from the base class's `Plugin`, so `settings` is typed here. */
	plugin: PanelPlugin;

	constructor(app: App, plugin: PanelPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const { containerEl } = this;
		containerEl.empty();

		new Setting(containerEl)
			.setName(t("创建示例面板", "Create a sample panel"))
			.setDesc(
				t(
					"新建一个包含多种组件的面板，用来快速了解 Panel 能做什么。",
					"Create a panel with several components, as a quick tour of what Panel can do.",
				),
			)
			.addButton((button) =>
				button
					.setButtonText(t("创建示例", "Create sample"))
					.setCta()
					.onClick(() => void this.plugin.createExamplePanel()),
			);

		new Setting(containerEl)
			.setName(t("新建面板的位置", "Where new panels go"))
			.setDesc(
				t(
					"功能区图标和文件夹右键菜单会把新面板建在这个文件夹里。",
					"The ribbon icon and the folder context menu create new panels in this folder.",
				),
			)
			.addText((text) =>
				text
					.setPlaceholder("panels")
					.setValue(this.plugin.settings.folder)
					.onChange(async (value) => {
						this.plugin.settings.folder = value.trim();
						await this.plugin.saveSettings();
					}),
			);

		new Setting(containerEl)
			.setName(t("启动时打开的面板", "Panel to open on startup"))
			.setDesc(
				t(
					"Obsidian 打开后自动显示这个面板；留空则什么都不做。",
					"Show this panel automatically when Obsidian starts. Leave empty to do nothing.",
				),
			)
			.addDropdown((dropdown) => {
				dropdown.addOption("", t("不打开", "Do not open"));
				for (const option of this.startupOptions()) {
					dropdown.addOption(option.value, option.label);
				}
				dropdown
					.setValue(this.plugin.settings.startupPanel)
					.onChange(async (value) => {
						this.plugin.settings.startupPanel = value;
						await this.plugin.saveSettings();
					});
			});

		this.displayCompanions(containerEl);
	}

	private displayCompanions(containerEl: HTMLElement): void {
		new Setting(containerEl).setName(t("推荐搭配的插件", "Recommended companion plugins")).setHeading();

		for (const companion of COMPANIONS) {
			const state = pluginState(this.app, companion.id);
			new Setting(containerEl)
				.setName(companion.name)
				.setDesc(`${companion.reason} ${stateLabel(state)}`)
				.addButton((button) => {
					if (state === "enabled") {
						button.setButtonText(t("已启用", "Enabled")).setDisabled(true);
						return;
					}
					button
						.setButtonText(state === "installed" ? t("去启用", "Enable") : t("去安装", "Install"))
						.setCta()
						.onClick(() => showPluginPage(companion.id));
				});
		}
	}

	/**
	 * Every `.panel` in the vault, plus the configured one if it has since been
	 * deleted. Dropping a dead path from the list would quietly turn a broken
	 * setting into "do not open", which reads as a choice the user never made.
	 */
	private startupOptions(): { value: string; label: string }[] {
		const options = this.panelFiles().map((file) => ({
			value: file.path,
			label: file.path,
		}));

		const current = this.plugin.settings.startupPanel;
		if (current && !options.some((option) => option.value === current)) {
			options.unshift({ value: current, label: `${current} ${t("（已找不到）", "(not found)")}` });
		}
		return options;
	}

	private panelFiles(): TFile[] {
		return this.app.vault
			.getFiles()
			.filter((file) => file.extension === PANEL_EXTENSION)
			.sort((a, b) => a.path.localeCompare(b.path));
	}
}
