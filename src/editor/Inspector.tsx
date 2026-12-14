import { APPEARANCE_DEFAULTS, APPEARANCE_FIELDS } from "../model/appearance.ts";
import { visibleFields } from "../model/fields.ts";
import { WIDTH_FIELD, isRow } from "../model/layout.ts";
import { getSpec, withDefaults } from "../model/registry.ts";
import { findNode, findParent } from "../model/tree.ts";
import { useRenderContext } from "../view/RenderContext.ts";
import { FieldControl } from "./FieldControl.tsx";
import { Icon } from "../view/Icon.tsx";
import { t, tr } from "../i18n.ts";

/**
 * The property panel for the selected node.
 *
 * Which fields appear, and in what order, comes entirely from the node's spec.
 * This component knows nothing about any particular component type.
 */
export function Inspector() {
	const ctx = useRenderContext();
	const node = ctx.selectedId ? findNode(ctx.file.root, ctx.selectedId) : null;

	if (!node) {
		return (
			<aside className="panel-inspector">
				<div className="panel-inspector__empty">
					{t("点一个组件，在这里改它的属性。", "Select a component to edit its properties here.")}
				</div>
			</aside>
		);
	}

	const spec = getSpec(node.type);
	if (!spec) {
		return (
			<aside className="panel-inspector">
				<div className="panel-inspector__empty">
					{t(
						`这是当前版本不认识的组件类型（${node.type}），无法编辑，但内容仍保留在文件里。`,
						`This version does not know the component type (${node.type}). It cannot be edited, but its content is kept in the file.`,
					)}
				</div>
			</aside>
		);
	}

	// A hand-written file may omit props the type declares; showing the spec's
	// defaults is more honest than showing empty controls. The appearance
	// defaults are not in any spec, every node has them, so they are merged
	// in here, underneath whatever the file actually says.
	const props = { ...APPEARANCE_DEFAULTS, ...withDefaults(node.type, node.props) };

	// Width is not this type's business. It means "my share of my parent's
	// row", so it appears exactly when there is a row to share. Declaring it in
	// every spec would put a control that does nothing on every node in every
	// list, and a control that quietly does nothing is worse than no control.
	const fields = [
		...visibleFields(spec.fields, props),
		...(isRow(findParent(ctx.file.root, node.id)) ? [WIDTH_FIELD] : []),
	];

	return (
		<aside className="panel-inspector">
			<header className="panel-inspector__head">
				<Icon name={spec.icon} />
				<span className="panel-inspector__title">{tr(spec.label)}</span>
				<code className="panel-inspector__id">{node.id}</code>
			</header>
			<div className="panel-inspector__fields">
				{fields.map((field) => (
					<FieldControl
						key={`${field.key}:${field.label}`}
						field={field}
						props={props}
						node={node}
						ctx={ctx}
					/>
				))}
				{/* The same four controls on every type. See model/appearance.ts
				    for why they are not in the specs. */}
				<div className="panel-inspector__section">{t("外观", "Appearance")}</div>
				{APPEARANCE_FIELDS.map((field) => (
					<FieldControl
						key={`appearance:${field.key}`}
						field={field}
						props={props}
						node={node}
						ctx={ctx}
					/>
				))}
			</div>
		</aside>
	);
}
