/**
 * Obsidian's command registry.
 *
 * `app.commands` is not in Obsidian's public typings. `App` declares keymap,
 * scope, workspace, vault, metadataCache and fileManager, and stops there, so
 * it is reached through an `unknown` cast, the same way `nodes/dailyNote.ts`
 * reaches `app.plugins` for Templater. It is still the right door: running a
 * command by id is what every plugin that offers "run a command" does.
 *
 * Everything untyped about it is confined to this file, so the rest of the
 * plugin imports two ordinary functions.
 */

import type { App, Command } from "obsidian";

interface CommandHost {
	commands?: {
		/** The documented entry point, present in every recent build. */
		listCommands?: () => Command[];
		/** The map it reads from; the fallback if `listCommands` ever goes. */
		commands?: Record<string, Command>;
		executeCommandById?: (id: string) => boolean;
	};
}

function host(app: App) {
	return (app as unknown as CommandHost).commands;
}

/** Every command the app currently offers, in palette order. */
export function allCommands(app: App): Command[] {
	const commands = host(app);
	if (typeof commands?.listCommands === "function") return commands.listCommands();
	return Object.values(commands?.commands ?? {});
}

/** The display name of a command, or `null` when the id no longer resolves. */
export function commandName(app: App, id: string): string | null {
	if (!id) return null;
	return allCommands(app).find((command) => command.id === id)?.name ?? null;
}

/**
 * Run a command by id.
 *
 * Returns `false` when the id does not resolve. A command id is a plugin's
 * promise, not a stable identifier, and plugins rename them between versions.
 * The caller turns that into a message naming the id instead of a click that
 * appears to do nothing.
 */
export function runCommand(app: App, id: string): boolean {
	const commands = host(app);
	if (typeof commands?.executeCommandById !== "function") return false;
	// Anything but an explicit `false` counts as run: the method reports failure
	// for an unknown id, and a build that returns nothing must not be read as
	// "no such command".
	return commands.executeCommandById(id) !== false;
}
