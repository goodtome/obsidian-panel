import type { App, TFile } from "obsidian";

import type { ListedNote, NoteSort, NoteSource, NoteView } from "../model/noteList.ts";
import { folderLabel, selectNotes } from "../model/noteList.ts";
import { asNumber, asString, clamp } from "../model/props.ts";
import { selectProp } from "../model/registry.ts";
import { useRenderContext } from "../view/RenderContext.ts";
import type { NodeRenderProps } from "./manifest.ts";
import { t } from "../i18n.ts";
import { moment } from "./moment.ts";
import { collectNotes, fileOf, frontmatterString } from "./noteSource.ts";
import { resolveAsset } from "./shared.ts";

/**
 * The notes under a folder or a tag, as a gallery or a list.
 *
 * Scoping is not decided here: `selectNotes` calls the same `scopeNotes` the
 * count and the chart use, so a list of `#项目` and a count of `#项目` cannot
 * show different numbers. What this file adds is the reading of frontmatter for
 * each row's title, cover and description, the part that needs a vault.
 *
 * A gallery without a cover property is still a gallery: it draws names in a
 * grid, which is what the old plugin's gallery actually looked like in this
 * vault, where every data view showed the file name and nothing else.
 */
export function NotesNode({ node }: NodeRenderProps) {
	const ctx = useRenderContext();

	const title = asString(node.props.title).trim();
	const source = selectProp(node.type, "source", node.props) as NoteSource;
	const target = asString(node.props.target).trim();
	const view = selectProp(node.type, "view", node.props) as NoteView;
	const sort = selectProp(node.type, "sort", node.props) as NoteSort;
	const limit = clamp(asNumber(node.props.limit, 12), 1, 100);
	const titleProp = asString(node.props.titleProp);
	const coverProp = asString(node.props.coverProp);
	const descProp = asString(node.props.descProp);

	// Tags are only read when the scope is a tag: `getAllTags` on the whole
	// vault is the expensive half of this, and a folder scope never needs it.
	const listed = selectNotes(collectNotes(ctx.app, source === "tag"), {
		source,
		target,
		sort,
		limit,
	});

	const open = (note: ListedNote) => {
		if (!ctx.interactive) return;
		void ctx.app.workspace.openLinkText(note.path, "", true);
	};

	return (
		<div className="panel-node panel-notes">
			{title ? <div className="panel-notes__title">{title}</div> : null}

			{listed.length === 0 ? (
				<div className="panel-notes__empty">
					{target
						? t(`「${target}」里还没有笔记`, `No notes in "${target}" yet`)
						: t("还没有可以列出的笔记", "No notes to list yet")}
				</div>
			) : view === "list" ? (
				<div className="panel-notes__list">
					{listed.map((note) => (
						<button
							type="button"
							className={`panel-notes__row${ctx.interactive ? " is-clickable" : ""}`}
							key={note.path}
							title={note.path}
							onClick={() => open(note)}
						>
							<span className="panel-notes__name">
								{titleOf(ctx.app, note, titleProp)}
							</span>
							<span className="panel-notes__meta">
								{folderLabel(note)} · {moment(note.mtime).format("YYYY-MM-DD")}
							</span>
						</button>
					))}
				</div>
			) : (
				<div className="panel-notes__gallery">
					{listed.map((note) => {
						const file = fileOf(ctx.app, note.path);
						const cover = coverOf(ctx.app, file, coverProp);
						const description = file ? frontmatterString(ctx.app, file, descProp) : "";

						return (
							<button
								type="button"
								className={`panel-notes__card${ctx.interactive ? " is-clickable" : ""}`}
								key={note.path}
								title={note.path}
								onClick={() => open(note)}
							>
								{cover ? (
									<span
										className="panel-notes__cover"
										style={{ backgroundImage: `url("${cover}")` }}
									/>
								) : null}
								<span className="panel-notes__name">
									{titleOf(ctx.app, note, titleProp)}
								</span>
								{description ? (
									<span className="panel-notes__desc">{description}</span>
								) : null}
							</button>
						);
					})}
				</div>
			)}
		</div>
	);
}

function titleOf(app: App, note: ListedNote, key: string): string {
	const file = fileOf(app, note.path);
	return (file ? frontmatterString(app, file, key) : "") || note.basename;
}

/**
 * The cover a note declares, as something an `<img>`-style background can load.
 *
 * A cover property is usually written as a wikilink (`[[图.png]]`), because
 * that is how it renders in the note; the brackets are not a path, so they are
 * stripped before resolving.
 */
function coverOf(app: App, file: TFile | null, key: string): string {
	if (!file) return "";
	const raw = frontmatterString(app, file, key);
	if (!raw) return "";
	const linked = /^!?\[\[([^\]|]+)(?:\|[^\]]+)?\]\]$/.exec(raw);
	return resolveAsset(app, linked ? linked[1] : raw);
}
