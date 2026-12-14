import { Notice, TFile, TFolder } from "obsidian";
import type { App } from "obsidian";

import type { NodeProps } from "../format/schema.ts";
import { t } from "../i18n.ts";
import { markScopes } from "../model/calendar.ts";
import {
	DEFAULT_DAY_NAME_FORMAT,
	DEFAULT_QUICK_NAME_FORMAT,
	dailyNoteTarget,
	expandDayTokens,
} from "../model/dailyNote.ts";
import type { DailyNoteTarget } from "../model/dailyNote.ts";
import { asString } from "../model/props.ts";
import type { RenderContextValue } from "../view/RenderContext.ts";

/**
 * Opening a day, and creating it when it is not there yet.
 *
 * Until now the calendar could only open notes: a day with no note was inert,
 * so writing one meant leaving the homepage for Obsidian's daily-note command or
 * Templater. And in this vault that route is not even right, because
 * `daily-notes.json` names a folder and a format the notes written since 2026 do
 * not use. So the panel works out the path itself, from two fields on the node,
 * and hands the templating to whoever the vault already trusts for it.
 *
 * Templater is reached through `app.plugins`, which is not in Obsidian's public
 * typings. It is still the right door to knock on: it is how every plugin that
 * creates a note from a template does it, the call is feature-detected, and a
 * vault without Templater gets an empty file rather than an error.
 */

/** The one method Panel needs from Templater, declared here so none of its types are imported. */
interface TemplaterApi {
	create_new_note_from_template(
		template: TFile,
		folder?: TFolder | string,
		filename?: string,
		openNewNote?: boolean,
	): Promise<TFile | undefined>;
}

interface PluginHost {
	plugins?: { plugins?: Record<string, unknown> };
}

/**
 * Paths being created right now.
 *
 * Two clicks on the same day must not make two notes, and looking on disk first
 * does not stop that: the check and the create are both asynchronous, so two
 * clicks in the same tick both pass it. Templater would then quietly file the
 * second one as `20261104 1.md`. Module-level because there is one vault.
 */
const creating = new Set<string>();

function templater(app: App): TemplaterApi | null {
	const host = app as unknown as PluginHost;
	const plugin = host.plugins?.plugins?.["templater-obsidian"] as
		| { templater?: TemplaterApi }
		| undefined;
	const api = plugin?.templater;
	return typeof api?.create_new_note_from_template === "function" ? api : null;
}

/** Open a vault path in a new tab: the panel should not be replaced by what it opens. */
export function openDay(ctx: RenderContextValue, path: string): void {
	const file = ctx.app.vault.getAbstractFileByPath(path);
	if (file instanceof TFile) void ctx.app.workspace.getLeaf("tab").openFile(file);
}

/**
 * Create the note for a day, then open it.
 *
 * A file already sitting at the target path is opened rather than created, so a
 * day whose note is filed somewhere the calendar does not mark still leads to
 * that note instead of to a second one beside it.
 */
export async function createDay(
	ctx: RenderContextValue,
	date: Date,
	props: NodeProps,
): Promise<void> {
	const app = ctx.app;
	const folder = createFolder(props);
	if (!folder) {
		new Notice(t("Panel：先给日历选一个日记文件夹，再点日期新建", "Panel: pick a daily note folder for the calendar before creating a day"));
		return;
	}

	const target = dailyNoteTarget(
		expandDayTokens(folder, date),
		expandDayTokens(nameFormat(props), date),
	);
	if (app.vault.getAbstractFileByPath(target.path)) {
		openDay(ctx, target.path);
		return;
	}
	if (creating.has(target.path)) return;

	creating.add(target.path);
	try {
		const file = await createNoteFile(app, target, asString(props.template).trim());
		await ctx.app.workspace.getLeaf("tab").openFile(file);
	} catch (error) {
		new Notice(`${t("Panel：新建", "Panel: could not create")} ${target.path}: ${String(error)}`);
	} finally {
		creating.delete(target.path);
	}
}

/** Where a new note goes: the field if it is set, else the first folder the calendar marks. */
function createFolder(props: NodeProps): string {
	const configured = asString(props.createFolder).trim();
	return configured || markScopes(asString(props.folder))[0] || "";
}

function nameFormat(props: NodeProps): string {
	return asString(props.nameFormat, DEFAULT_DAY_NAME_FORMAT).trim() || DEFAULT_DAY_NAME_FORMAT;
}

/**
 * Make the file, with the template applied when there is one to apply.
 *
 * Without a template the file is created *empty*, which is not a shrug: an empty
 * file is exactly the shape Templater's own folder trigger fills, so a vault
 * that maps a folder to a template gets that template without the panel knowing
 * anything about it.
 *
 * Exported because the check-in and the form create notes by the same rule,
 * same folder tokens, same template route, but without opening them: a
 * dashboard should not be replaced, or buried, by what it just wrote.
 */
export async function createNoteFile(
	app: App,
	target: DailyNoteTarget,
	templatePath: string,
): Promise<TFile> {
	const api = templatePath ? templater(app) : null;
	const template = templatePath ? app.vault.getAbstractFileByPath(templatePath) : null;

	if (api && template instanceof TFile) {
		// Templater makes the folder it needs and marks the path as its own, so its
		// folder trigger will not come along and fill the file a second time.
		const file = await api.create_new_note_from_template(
			template,
			target.folder,
			target.name,
			false,
		);
		if (file) return file;
	}

	if (templatePath) {
		// Say which half is missing: the fix for each is different.
		const reason = !api
			? t(
					"套模板需要 Templater 插件，可以在「设置 → Panel → 推荐搭配的插件」里打开它的安装页",
					"Applying a template needs the Templater plugin. Its install page is under Settings > Panel > Recommended companion plugins.",
				)
			: !(template instanceof TFile)
				? t(`没找到模板 ${templatePath}`, `Template not found: ${templatePath}`)
				: t(
						`Templater 没能套用模板 ${templatePath}`,
						`Templater could not apply the template ${templatePath}`,
					);
		new Notice(
			t(`Panel：${reason}。先建了一个空文件。`, `Panel: ${reason}. A blank file was created instead.`),
			8000,
		);
	}

	await ensureFolder(app, target.folder);
	return await app.vault.create(target.path, "");
}

/**
 * A note for a "new note" click action, then open it.
 *
 * Unlike the form's note, this one is opened: the button says "新建笔记", so the
 * point of pressing it is to start writing. The name is to the second, which is
 * what makes the button pressable twice without the second press landing on the
 * first note; `uniqueTarget` covers the case where two presses share a second.
 */
export async function createQuickNote(
	ctx: RenderContextValue,
	props: NodeProps,
): Promise<void> {
	const app = ctx.app;
	const now = new Date();
	const folder = expandDayTokens(asString(props.createFolder).trim(), now);
	const format = asString(props.createFormat).trim() || DEFAULT_QUICK_NAME_FORMAT;
	const target = uniqueTarget(app, dailyNoteTarget(folder, expandDayTokens(format, now)));
	if (creating.has(target.path)) return;

	creating.add(target.path);
	try {
		const file = await createNoteFile(app, target, asString(props.createTemplate).trim());
		await app.workspace.getLeaf("tab").openFile(file);
	} catch (error) {
		new Notice(`${t("Panel：新建", "Panel: could not create")} ${target.path}: ${String(error)}`);
	} finally {
		creating.delete(target.path);
	}
}

/**
 * The target, with a numeric suffix if that path is already taken.
 *
 * Used where the name is not guaranteed unique by construction (a quick note to
 * the second, a form submission). The bound keeps a vault that somehow holds a
 * hundred files of one name from looping forever.
 */
export function uniqueTarget(app: App, base: DailyNoteTarget): DailyNoteTarget {
	let target = base;
	for (let suffix = 2; app.vault.getAbstractFileByPath(target.path) && suffix < 100; suffix += 1) {
		target = dailyNoteTarget(base.folder, `${base.name}-${suffix}`);
	}
	return target;
}

/**
 * Create a folder and whatever is missing above it.
 *
 * `vault.createFolder` refuses a path that already exists, so each level is
 * checked. And the levels are walked one at a time because a single call is
 * only guaranteed to make the last one.
 */
export async function ensureFolder(app: App, folder: string): Promise<void> {
	if (!folder) return;

	let path = "";
	for (const part of folder.split("/")) {
		path = path ? `${path}/${part}` : part;
		if (app.vault.getAbstractFileByPath(path) instanceof TFolder) continue;
		await app.vault.createFolder(path);
	}
}
