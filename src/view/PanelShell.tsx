import { Platform } from "obsidian";

import { Inspector } from "../editor/Inspector.tsx";
import { t } from "../i18n.ts";
import { IconButton } from "./Icon.tsx";
import { Canvas } from "./Canvas.tsx";

/**
 * The chrome around a panel: the mode bar, the scrolling canvas, and the
 * inspector when editing.
 *
 * Kept apart from `PanelView` so the view class stays about the file lifecycle
 * and this stays about layout.
 */
export function PanelShell({
	editable,
	onToggleEdit,
	canUndo,
	canRedo,
	onUndo,
	onRedo,
	error,
	raw,
	warnings,
}: {
	editable: boolean;
	onToggleEdit: () => void;
	canUndo: boolean;
	canRedo: boolean;
	onUndo: () => void;
	onRedo: () => void;
	error: string | null;
	raw: string;
	warnings: string[];
}) {
	const broken = error !== null;
	const editing = editable && !broken;

	return (
		<div className="panel-shell">
			<div className="panel-shell__bar">
				<span className="panel-shell__hint">
					{broken
						? t("文件无法解析", "Could not read this file")
						: editing
							? Platform.isMobile
								? t("点组件选中，用工具条调整顺序", "Tap a component to select it, then reorder it with the toolbar")
								: t("点组件选中，拖动排序", "Click a component to select it, drag to reorder")
							: ""}
				</span>
				<div className="panel-shell__actions">
					{editing ? (
						<>
							<IconButton
								icon="undo-2"
								label={t("撤销（Ctrl/Cmd+Z）", "Undo (Ctrl/Cmd+Z)")}
								disabled={!canUndo}
								onClick={onUndo}
							/>
							<IconButton
								icon="redo-2"
								label={t("重做（Ctrl/Cmd+Shift+Z）", "Redo (Ctrl/Cmd+Shift+Z)")}
								disabled={!canRedo}
								onClick={onRedo}
							/>
						</>
					) : null}
					{broken ? null : (
						<button type="button" className="panel-shell__toggle" onClick={onToggleEdit}>
							{editing ? t("完成", "Done") : t("编辑", "Edit")}
						</button>
					)}
				</div>
			</div>

			<div className={`panel-shell__body${editing ? " is-editing" : ""}`}>
				<div className="panel-shell__canvas">
					{error === null ? <Canvas /> : <ParseError message={error} raw={raw} />}
					{warnings.length > 0 ? <WarningBanner warnings={warnings} /> : null}
				</div>
				{editing ? <Inspector /> : null}
			</div>
		</div>
	);
}

/**
 * Shown instead of the panel when the file cannot be read at all.
 *
 * The raw text is included on purpose: this format is meant to be hand-edited,
 * so the fastest way out of a broken file is to look at it and fix it.
 */
function ParseError({ message, raw }: { message: string; raw: string }) {
	return (
		<div className="panel-error">
			<div className="panel-error__title">{t("这个面板打不开", "This panel cannot be opened")}</div>
			<div className="panel-error__message">{message}</div>
			<details>
				<summary>{t("查看原始内容", "View raw content")}</summary>
				<pre>{raw}</pre>
			</details>
		</div>
	);
}

function WarningBanner({ warnings }: { warnings: string[] }) {
	return (
		<details className="panel-warnings">
			<summary>
				{t(
					`读取时发现 ${warnings.length} 处问题（内容已尽量保留）`,
					`Found ${warnings.length} issue(s) while reading (content kept where possible)`,
				)}
			</summary>
			<ul>
				{warnings.map((warning) => (
					<li key={warning}>{warning}</li>
				))}
			</ul>
		</details>
	);
}
