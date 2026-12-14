import type { App } from "obsidian";
import { t } from "../i18n.ts";
import { Notice } from "obsidian";

import type { NodeProps } from "../format/schema.ts";
import { actionIsUsable } from "../model/clickAction.ts";
import { asString } from "../model/props.ts";
import { runCommand } from "../commands.ts";
import { createQuickNote } from "./dailyNote.ts";
import { updateProperty } from "./propertyWrite.ts";
import { useRenderContext } from "../view/RenderContext.ts";
import type { RenderContextValue } from "../view/RenderContext.ts";

/**
 * Turn whatever the user typed in a cover field into something an `<img>` can
 * load: an external URL passes through, a vault path is resolved to a resource
 * URL, and an unresolvable value returns empty so the cover is simply omitted.
 */
export function resolveAsset(app: App, value: string): string {
	const trimmed = value.trim();
	if (!trimmed) return "";
	if (/^(https?:|data:|app:|file:)/i.test(trimmed)) return trimmed;

	const file = app.metadataCache.getFirstLinkpathDest(trimmed, "");
	if (file) return app.vault.getResourcePath(file);
	return app.vault.adapter.getResourcePath(trimmed);
}

/**
 * The click handler for a node, or `null` when it has no usable target.
 *
 * Returning `null` rather than a no-op lets callers drop the pointer cursor and
 * the keyboard affordance entirely, so a non-clickable card does not lie about
 * being clickable.
 *
 * In edit mode a click selects the node, so navigation is suppressed. The same
 * rule Obsidian's own live preview follows.
 */
export function useLinkRunner(props: NodeProps): (() => void) | null {
	const ctx = useRenderContext();
	if (!ctx.interactive || !actionIsUsable(props)) return null;
	return () => runAction(ctx, props);
}

function runAction(ctx: RenderContextValue, props: NodeProps): void {
	const kind = asString(props.linkKind, "none");
	const target = asString(props.linkTarget).trim();

	switch (kind) {
		case "file":
			void ctx.app.workspace.openLinkText(target, "", false);
			return;
		case "search":
			// Obsidian has no public "open search with this query" API; the URI
			// handler is the supported way in and works from inside the app.
			window.open(`obsidian://search?query=${encodeURIComponent(target)}`);
			return;
		case "url":
			window.open(target, "_blank");
			return;
		case "command": {
			const id = asString(props.commandId).trim();
			// An id is a plugin's promise, not an identifier: plugins rename and
			// remove them between versions. Say which one went missing instead of
			// leaving a click that does nothing.
			if (!runCommand(ctx.app, id)) {
				new Notice(`${t("Panel：找不到命令", "Panel: command not found:")} ${id} ${t("（插件升级后命令 ID 可能会变）", "(a plugin update may have changed the command ID)")}`);
			}
			return;
		}
		case "property":
			void updateProperty(ctx, props);
			return;
		case "create":
			void createQuickNote(ctx, props);
			return;
		default:
			return;
	}
}
