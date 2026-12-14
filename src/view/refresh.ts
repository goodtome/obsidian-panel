import type { App, Component } from "obsidian";

import type { Scheduler } from "../model/refresh.ts";

/** The window's timers, as a `Scheduler`. */
export const windowScheduler: Scheduler = {
	set: (delayMs, run) => window.setTimeout(run, delayMs),
	clear: (handle) => window.clearTimeout(handle as number),
};

/**
 * How long a burst of vault changes is collected before one repaint.
 *
 * Long enough that a sync dropping a hundred notes costs one repaint instead of
 * a hundred; short enough that writing a note and looking up at the homepage
 * feels immediate. A repaint of the homepage is a few milliseconds, so the
 * delay is the only part of this a person can perceive, and only while they
 * are watching the number it changes.
 */
export const REPAINT_DELAY_MS = 400;

/**
 * Ask for a repaint whenever the vault changes underneath a panel.
 *
 * A panel draws the vault: how many notes a folder holds, what a chart's bars
 * are, which days a calendar marks. So a note created in another pane makes
 * what is on screen wrong. Nothing else would say so: a panel view is told
 * about its own file and about nothing else, which is the one gap that the
 * file lifecycle does not close.
 *
 * Which events, and why not more:
 *
 * - `create` / `delete` / `rename` change what a count counts and which folder
 *   a bar belongs to.
 * - `metadataCache.changed` is what a tag *is*: tags live in a note's metadata,
 *   so a tag count or a tag chart is only ever as fresh as the cache.
 * - `resolved` fires once, when the cache finishes its first pass over the
 *   vault. Without it a panel opened during startup can read a half-built cache
 *   and show a tag count short by most of the vault, and then, with no vault
 *   event coming afterwards, keep showing it.
 *
 * Deliberately not `modify`: the text of a note changes no number a panel
 * draws (counts and charts read paths and dates, not content), and the markdown
 * nodes that *do* care about content are rendered by Obsidian, which re-renders
 * them itself when the file they came from changes.
 */
export function watchVault(component: Component, app: App, schedule: () => void): void {
	const repaint = () => schedule();
	component.registerEvent(app.vault.on("create", repaint));
	component.registerEvent(app.vault.on("delete", repaint));
	component.registerEvent(app.vault.on("rename", repaint));
	component.registerEvent(app.metadataCache.on("changed", repaint));
	component.registerEvent(app.metadataCache.on("resolved", repaint));
}
