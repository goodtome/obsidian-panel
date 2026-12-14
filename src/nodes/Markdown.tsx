import { useEffect, useMemo, useRef, useState } from "react";
import { Component, MarkdownRenderer } from "obsidian";

import type { NodeRenderProps } from "./manifest.ts";
import { t } from "../i18n.ts";
import { stripFrontmatter } from "../model/markdown.ts";
import { asString } from "../model/props.ts";
import { selectProp } from "../model/registry.ts";
import { useRenderContext } from "../view/RenderContext.ts";

/** How long typing in the source field waits before the preview catches up. */
const REDRAW_DELAY_MS = 180;

/**
 * Markdown, rendered by Obsidian itself.
 *
 * This is the whole reason a panel is worth building on top of the vault rather
 * than beside it: wikilinks, callouts, embeds, Dataview and Tasks all work here
 * without Panel knowing anything about them.
 *
 * Two sources, one renderer: text typed into the node, or the body of a note
 * named in `file`. A note is read from disk rather than embedded with `![[…]]`
 * so that the panel's own frame, title and max-height apply to it, and so the
 * frontmatter can be dropped. An embedded note shows it, a dashboard tile
 * should not.
 *
 * The rendered subtree is owned by a `Component` created per mount, so anything
 * a block spawns (a dataviewjs interval, an embedded note) is torn down when
 * the node goes away or its source changes.
 */
export function MarkdownNode({ node }: NodeRenderProps) {
	const ctx = useRenderContext();
	const container = useRef<HTMLDivElement>(null);
	/** False until this node has drawn once, so opening a panel is never deferred. */
	const drawn = useRef(false);

	const inline = asString(node.props.source);
	const file = asString(node.props.file).trim();
	const align = selectProp(node.type, "align", node.props);

	// A metadata lookup, not a disk read, so resolving on every render is cheap.
	// and a note renamed while the panel is open keeps resolving.
	const target = useMemo(
		() => (file ? ctx.app.metadataCache.getFirstLinkpathDest(file, ctx.sourcePath) : null),
		[file, ctx.app, ctx.sourcePath],
	);
	const [body, setBody] = useState<string | null>(null);

	useEffect(() => {
		if (!target) {
			setBody(null);
			return;
		}

		let cancelled = false;
		setBody(null);

		const read = async () => {
			const text = await ctx.app.vault.cachedRead(target);
			if (!cancelled) setBody(stripFrontmatter(text));
		};
		void read();

		// The note is the content here, so editing it has to redraw the tile.
		// otherwise a dashboard shows what the note said when the panel opened.
		const ref = ctx.app.vault.on("modify", (changed) => {
			if (changed.path === target.path) void read();
		});

		return () => {
			cancelled = true;
			ctx.app.vault.offref(ref);
		};
	}, [target, ctx.app]);

	const text = file ? (body ?? "") : inline;
	// Links inside a note resolve against that note, not against the panel file.
	const renderPath = target?.path ?? ctx.sourcePath;

	useEffect(() => {
		const el = container.current;
		if (!el || !text.trim()) return;

		const owner = new Component();
		owner.load();
		let cancelled = false;

		const draw = () => {
			if (cancelled) return;
			el.empty();
			void MarkdownRenderer.render(ctx.app, text, el, renderPath, owner).catch(
				(error) => {
					console.error("Panel: markdown render failed", error);
				},
			);
		};

		// Mounting draws at once; later edits wait a beat. Re-running Obsidian's
		// renderer, and any Dataview block inside it, on every keystroke would
		// make the source field unpleasant to type in.
		const delay = drawn.current ? REDRAW_DELAY_MS : 0;
		drawn.current = true;
		let handle = 0;
		if (delay === 0) {
			draw();
		} else {
			handle = window.setTimeout(draw, delay);
		}

		return () => {
			cancelled = true;
			if (handle) window.clearTimeout(handle);
			owner.unload();
			// Deliberately no `el.empty()`: the previous render stays on screen
			// until the next one replaces it, so a debounced redraw does not
			// flash blank first.
		};
	}, [text, renderPath, ctx.app]);

	if (file) {
		// A missing note is said out loud: a blank tile reads as "the plugin is
		// broken", and the file field is exactly where the typo is.
		if (!target) return <div className="panel-markdown is-empty">{t("没找到「", "Not found: ")}{file}{t("」", "")}</div>;
		if (body === null) return <div className="panel-markdown" />;
		if (!body.trim()) return <div className="panel-markdown is-empty">{t("这篇笔记是空的", "This note is empty")}</div>;
	} else if (!inline.trim()) {
		return <div className="panel-markdown is-empty">{t("还没有内容", "Nothing here yet")}</div>;
	}

	return (
		<div
			ref={container}
			// `markdown-rendered` is Obsidian's own class for a rendered note, so
			// headings, lists, callouts and tables inherit the theme's typography
			// instead of falling back to bare browser defaults.
			className={`panel-markdown markdown-rendered panel-markdown--${align}`}
		/>
	);
}
