import { moment as obsidianMoment } from "obsidian";

/**
 * Obsidian ships moment and re-exports it, but the bundled typings describe the
 * moment *namespace* rather than the callable, so `moment(date)` fails to
 * typecheck even though it works at runtime.
 *
 * Narrowing it once here keeps the cast out of every caller, and states the
 * only part of moment's surface this plugin actually uses.
 */
export interface MomentLike {
	format(pattern: string): string;
}

export const moment = obsidianMoment as unknown as (
	input?: Date | number | string,
) => MomentLike;
