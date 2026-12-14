import { TFile } from "obsidian";

import type { AttachmentFile, AttachmentSort } from "../model/attachments.ts";
import { isImageExtension, pickAttachments } from "../model/attachments.ts";
import { asBoolean, asNumber, asString, clamp } from "../model/props.ts";
import { selectProp } from "../model/registry.ts";
import { useRenderContext } from "../view/RenderContext.ts";
import type { RenderContextValue } from "../view/RenderContext.ts";
import type { NodeRenderProps } from "./manifest.ts";
import { t } from "../i18n.ts";

/**
 * A wall of files, chosen by extension.
 *
 * This is the one node that reads the whole vault, not just the markdown part:
 * `vault.getFiles()` includes attachments, and the extension list is the filter,
 * the shape the old plugin's attachment library had, where six tabs were six
 * extension lists.
 *
 * Images get a thumbnail, everything else an extension badge, because a wall of
 * identical PDF icons is less useful than one that says "PDF" plainly.
 */
export function AttachmentsNode({ node }: NodeRenderProps) {
	const ctx = useRenderContext();

	const title = asString(node.props.title).trim();
	const folder = asString(node.props.folder);
	const extensions = asString(node.props.extensions);
	const sort = selectProp(node.type, "sort", node.props) as AttachmentSort;
	const limit = clamp(asNumber(node.props.limit, 40), 1, 200);
	const showCount = asBoolean(node.props.showCount, true);

	const files = ctx.app.vault.getFiles();
	const byPath = new Map(files.map((file) => [file.path, file]));
	const { items, total } = pickAttachments(files.map(toRecord), {
		folder,
		extensions,
		sort,
		limit,
	});

	const open = (item: AttachmentFile) => {
		if (!ctx.interactive) return;
		const file = byPath.get(item.path);
		if (file) void ctx.app.workspace.getLeaf("tab").openFile(file);
	};

	return (
		<div className="panel-node panel-attachments">
			{title ? <div className="panel-attachments__title">{title}</div> : null}

			{items.length === 0 ? (
				<div className="panel-attachments__empty">
					{extensions.trim()
					? t(`没有 ${extensions.trim()} 文件`, `No ${extensions.trim()} files`)
					: t("这个地方没有附件", "No attachments here")}
				</div>
			) : (
				<div className="panel-attachments__grid">
					{items.map((item) => {
						const src = imageSource(ctx, byPath.get(item.path), item);
						return (
							<button
								type="button"
								className={`panel-attachments__item${ctx.interactive ? " is-clickable" : ""}`}
								key={item.path}
								title={item.path}
								onClick={() => open(item)}
							>
								{src ? (
									<img className="panel-attachments__thumb" src={src} alt="" loading="lazy" />
								) : (
									<span className="panel-attachments__badge">
										{item.ext ? item.ext.toUpperCase() : t("文件", "File")}
									</span>
								)}
								<span className="panel-attachments__name">{item.basename}</span>
							</button>
						);
					})}
				</div>
			)}

			{showCount && items.length > 0 ? (
				<div className="panel-attachments__count">
					{t(`共 ${total} 个`, `${total} total`)}
						{total > items.length ? t(`，显示前 ${items.length} 个`, `, showing the first ${items.length}`) : ""}
				</div>
			) : null}
		</div>
	);
}

function toRecord(file: TFile): AttachmentFile {
	return {
		path: file.path,
		basename: file.basename,
		ext: file.extension.toLowerCase(),
		ctime: file.stat.ctime,
		mtime: file.stat.mtime,
	};
}

/** A resource URL for an image, or `""` for anything that is not one. */
function imageSource(
	ctx: RenderContextValue,
	file: TFile | undefined,
	item: AttachmentFile,
): string {
	if (!file || !isImageExtension(item.ext)) return "";
	return ctx.app.vault.getResourcePath(file);
}
