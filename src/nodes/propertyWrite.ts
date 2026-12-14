/**
 * Setting one frontmatter property on one note.
 *
 * The "property" click action needs a target note, a property name and a value.
 * Which note is the subtle part: clicking a button inside a panel activates the
 * *panel's* leaf, so `workspace.getActiveFile()` answers "the `.panel` file".
 * JSON, with no frontmatter to set. So an empty target means "the note you were
 * reading", resolved as the active file when that is a markdown note (which is
 * the case inside `PanelEmbed`, where the panel lives in the note itself) and
 * otherwise as the most recently opened markdown leaf.
 */

import { Notice, TFile } from "obsidian";
import type { App } from "obsidian";

import type { NodeProps } from "../format/schema.ts";
import { t } from "../i18n.ts";
import { applyPropertyWrite, planPropertyWrite } from "../model/clickAction.ts";
import { asString } from "../model/props.ts";
import type { RenderContextValue } from "../view/RenderContext.ts";
import { editFrontMatter } from "./vaultWrite.ts";

/** The note named by the action, or the one the panel was opened next to. */
export function targetFile(app: App, configured: string): TFile | null {
	const trimmed = configured.trim();
	if (trimmed) {
		// `getFirstLinkpathDest` accepts what a wikilink would: `note`, `folder/note`,
		// even `note.md`. The exact-path lookup catches anything it misses.
		const resolved =
			app.metadataCache.getFirstLinkpathDest(trimmed, "") ??
			app.vault.getAbstractFileByPath(trimmed);
		return resolved instanceof TFile ? resolved : null;
	}

	const active = app.workspace.getActiveFile();
	if (active && active.extension === "md") return active;

	// The panel's own leaf is active when a button in it was just clicked, which
	// rules out `getActiveFile`. `getLastOpenFiles` is newest first, and reads
	// "the note you had open a moment ago". Switching tabs does not reorder it,
	// so the note beside the panel stays at the top. It lists folders and
	// deleted paths too, hence the resolve-and-check.
	for (const path of app.workspace.getLastOpenFiles()) {
		const file = app.vault.getAbstractFileByPath(path);
		if (file instanceof TFile && file.extension === "md") return file;
	}

	// Nothing recent survived: any markdown leaf that is still open will do.
	for (const leaf of app.workspace.getLeavesOfType("markdown")) {
		// Only markdown views carry a `file`; the cast keeps this from narrowing
		// every leaf type on the way in.
		const file = (leaf.view as { file?: TFile | null }).file;
		if (file instanceof TFile && file.extension === "md") return file;
	}
	return null;
}

/** Run the "property" action: work out the value, then write it. */
export async function updateProperty(ctx: RenderContextValue, props: NodeProps): Promise<void> {
	const app = ctx.app;
	const name = asString(props.propertyName).trim();
	if (!name) {
		new Notice(t("Panel：先给这个动作填一个属性名", "Panel: give this action a property name first"));
		return;
	}

	// Validate before touching the file: an empty or non-numeric value must not
	// half-write a note and then complain.
	const plan = planPropertyWrite(asString(props.propertyKind, "text"), asString(props.propertyValue));
	if (!plan.ok) {
		new Notice(`${t("Panel：", "Panel: ")}${name}, ${plan.message}`);
		return;
	}

	const file = targetFile(app, asString(props.propertyFile));
	if (!file) {
		new Notice(t("Panel：没找到要改的笔记，先打开一篇，或在这个动作里指定文件", "Panel: no note to update. Open one first, or name a file in this action."));
		return;
	}
	if (file.extension !== "md") {
		new Notice(`${t("Panel：", "Panel: ")}${file.path} ${t("不是 markdown 笔记，没有属性可改", "is not a Markdown note, so it has no properties to change")}`);
		return;
	}

	try {
		const landed = await editFrontMatter(app, file, (frontmatter) => {
			const value = applyPropertyWrite(plan.write, frontmatter[name]);
			frontmatter[name] = value;
			return value;
		});
		const shown =
			typeof landed === "boolean"
				? landed
					? t("是", "true")
					: t("否", "false")
				: String(landed ?? "");
		new Notice(`${t("Panel：", "Panel: ")}${t(`${file.basename} 的 ${name} 已设为 ${shown}`, `${file.basename} · ${name} is now ${shown}`)}`);
	} catch (error) {
		new Notice(`${t("Panel：改", "Panel: could not change the properties of")} ${file.path}: ${String(error)}`);
	}
}
