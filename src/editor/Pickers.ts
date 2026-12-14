import { FuzzySuggestModal, TFile, TFolder } from "obsidian";
import type { App, Command, FuzzyMatch } from "obsidian";

import { allCommands } from "../commands.ts";
import { t } from "../i18n.ts";

/**
 * Vault pickers for the `file` and `folder` fields.
 *
 * Typing a path by hand is possible but guessing whether it is `assets/x.png`
 * or `components/assets/x.png` is exactly the kind of thing a picker should
 * answer, and Obsidian already ships the fuzzy search to do it.
 */
export class FilePicker extends FuzzySuggestModal<TFile> {
	private readonly extensions: readonly string[];
	private readonly onPick: (path: string) => void;

	constructor(app: App, extensions: readonly string[], onPick: (path: string) => void) {
		super(app);
		this.extensions = extensions;
		this.onPick = onPick;
		this.setPlaceholder(t("选择文件", "Choose a file"));
	}

	getItems(): TFile[] {
		const files = this.app.vault.getFiles();
		if (this.extensions.length === 0) return files;
		return files.filter((file) => this.extensions.includes(file.extension));
	}

	getItemText(file: TFile): string {
		return file.path;
	}

	onChooseItem(file: TFile): void {
		this.onPick(file.path);
	}
}

export class FolderPicker extends FuzzySuggestModal<TFolder> {
	private readonly onPick: (path: string) => void;

	constructor(app: App, onPick: (path: string) => void) {
		super(app);
		this.onPick = onPick;
		this.setPlaceholder(t("选择文件夹", "Choose a folder"));
	}

	getItems(): TFolder[] {
		const folders: TFolder[] = [];
		const collect = (folder: TFolder) => {
			for (const child of folder.children) {
				if (child instanceof TFolder) {
					folders.push(child);
					collect(child);
				}
			}
		};
		collect(this.app.vault.getRoot());
		return folders;
	}

	getItemText(folder: TFolder): string {
		return folder.path;
	}

	onChooseItem(folder: TFolder): void {
		this.onPick(folder.path);
	}
}

/**
 * Pick a command, by name.
 *
 * There are ~200 commands in a vault this size, so a `<select>` is not an
 * option and a plain text field means looking the id up somewhere else first.
 * The id is shown beside each name because two plugins can register the same
 * human label, and because the file stores the id, not the name.
 */
export class CommandPicker extends FuzzySuggestModal<Command> {
	private readonly onPick: (id: string) => void;

	constructor(app: App, onPick: (id: string) => void) {
		super(app);
		this.onPick = onPick;
		this.setPlaceholder(t("搜索命令", "Search commands"));
	}

	getItems(): Command[] {
		return allCommands(this.app);
	}

	// The name is what gets fuzzy-matched; the id is decoration.
	getItemText(command: Command): string {
		return command.name;
	}

	renderSuggestion(match: FuzzyMatch<Command>, el: HTMLElement): void {
		el.setText(match.item.name);
		const id = el.createSpan({ cls: "panel-command-picker__id", text: match.item.id });
		id.setAttribute("aria-hidden", "true");
	}

	onChooseItem(command: Command): void {
		this.onPick(command.id);
	}
}
