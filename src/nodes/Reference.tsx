import { useEffect, useState } from "react";

import type { PanelFile } from "../format/schema.ts";
import { parsePanelSafe, serializePanel } from "../format/io.ts";
import { asString } from "../model/props.ts";
import { resolvePanelFile } from "../embed/resolvePanel.ts";
import { Canvas } from "../view/Canvas.tsx";
import { RenderContext, useRenderContext } from "../view/RenderContext.ts";
import type { NodeRenderProps } from "./manifest.ts";
import { t } from "../i18n.ts";

/**
 * Another panel, drawn inside this one, read-only.
 *
 * The point is composition: a dashboard can pull in a shared block, a
 * calendar, a quote, a set of links, without copying its nodes into every
 * panel that wants them. So this follows the same rule as an embed in a note:
 * no mode bar, no inspector, no selection. Editing happens in the panel's own
 * tab, and this one picks the change up.
 *
 * Three ways it can fail to draw, each said out loud rather than left blank: no
 * file chosen, a name that resolves to nothing, and a panel that (directly or
 * through another reference) contains itself. The last one is why the render
 * context carries the chain of panels being drawn. Without it, a pair of
 * panels referencing each other would recurse until the app fell over.
 */
export function ReferenceNode({ node }: NodeRenderProps) {
	const ctx = useRenderContext();
	const raw = asString(node.props.file).trim();
	const title = asString(node.props.title).trim();

	const target = raw ? resolvePanelFile(ctx.app, raw, ctx.sourcePath) : null;
	const targetPath = target?.path ?? "";
	const cycle = targetPath !== "" && ctx.panelChain.includes(targetPath);

	const [panel, setPanel] = useState<PanelFile | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [version, setVersion] = useState(0);

	// A panel tab is repainted when the vault changes, but never for a plain
	// `modify`, and that is exactly what editing the referenced panel is.
	// Watching for it here keeps the reference in step while it is on screen.
	useEffect(() => {
		if (!targetPath) return;
		const ref = ctx.app.vault.on("modify", (file) => {
			if (file.path === targetPath) setVersion((current) => current + 1);
		});
		return () => ctx.app.vault.offref(ref);
	}, [ctx.app, targetPath]);

	useEffect(() => {
		if (!target || cycle) {
			setPanel(null);
			setError(null);
			return;
		}

		let cancelled = false;
		void ctx.app.vault.cachedRead(target).then(
			(text) => {
				if (cancelled) return;
				const parsed = parsePanelSafe(text);
				setPanel(parsed.ok ? parsed.result.file : null);
				setError(parsed.ok ? null : parsed.error);
			},
			(reason: unknown) => {
				if (cancelled) return;
				setPanel(null);
				setError(String(reason));
			},
		);
		return () => {
			cancelled = true;
		};
	}, [ctx.app, target, cycle, version]);

	return (
		<div className="panel-node panel-reference">
			{title ? <div className="panel-reference__title">{title}</div> : null}

			{!raw ? (
				<Hint text={t("先选一个要引用的 .panel 文件", "Select a .panel file to reference first")} />
			) : cycle ? (
				<Hint text={t(`循环引用：${targetPath}`, `Circular reference: ${targetPath}`)} />
			) : !target ? (
				<Hint text={t(`找不到面板「${raw}」`, `Panel not found: "${raw}"`)} />
			) : error !== null ? (
				<Hint text={t(`${target.basename} 无法解析：${error}`, `${target.basename} could not be parsed: ${error}`)} />
			) : !panel ? (
				<Hint text="…" />
			) : (
				<div className="panel-reference__body">
					<RenderContext.Provider
						value={{
							...ctx,
							sourcePath: target.path,
							file: panel,
							editable: false,
							// Inert while the outer panel is being edited: the click
							// belongs to selecting this node, not to whatever the
							// referenced panel would do with it.
							interactive: ctx.interactive,
							selectedId: null,
							select: () => undefined,
							// Nothing in a read-only body can call this, but writing
							// through beats dropping an edit if that ever changes.
							apply: (next) => {
								void ctx.app.vault.process(target, () => serializePanel(next));
							},
							panelChain: [...ctx.panelChain, target.path],
						}}
					>
						<Canvas />
					</RenderContext.Provider>
				</div>
			)}
		</div>
	);
}

function Hint({ text }: { text: string }) {
	return <div className="panel-reference__hint">{text}</div>;
}
