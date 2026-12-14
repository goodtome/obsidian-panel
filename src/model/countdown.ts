/**
 * The countdown / stopwatch reading.
 *
 * One widget covers both directions because the arithmetic is the same and only
 * the caption differs: "还剩 12 天" and "已过去 12 天" are the same subtraction
 * with the sign read aloud. Kept pure so the awkward parts, a target that has
 * already passed, a day count that must not be off by one because of the hour,
 * are covered by tests rather than noticed on a dashboard.
 */

import { startOfDay } from "./dates.ts";
import { t } from "../i18n.ts";

/** Which side of the target the widget talks about. */
export const COUNTDOWN_MODES = ["down", "up"] as const;

export type CountdownMode = (typeof COUNTDOWN_MODES)[number];

/** How finely the distance is counted. */
export const COUNTDOWN_UNITS = ["day", "hour", "minute"] as const;

export type CountdownUnit = (typeof COUNTDOWN_UNITS)[number];

const UNIT_MS: Record<CountdownUnit, number> = {
	day: 86_400_000,
	hour: 3_600_000,
	minute: 60_000,
};

const UNIT_LABELS: Record<CountdownUnit, string> = {
	day: t("天", "days"),
	hour: t("小时", "hours"),
	minute: t("分钟", "minutes"),
};

export interface CountdownRead {
	/** Whole units between now and the target, never negative. */
	value: number;
	/** 天 / 小时 / 分钟. */
	unitLabel: string;
	/** 还剩 / 已过去 / 还有. */
	caption: string;
	/** A countdown whose target is behind us. */
	expired: boolean;
}

/**
 * How far apart the two dates are, in whole units.
 *
 * Days are counted between calendar days, not by dividing milliseconds: a
 * deadline at 23:00 tomorrow is "1 天" at 10:00 today, but the raw difference is
 * 13 hours, which floors to 0 and ceils to 1 depending on which way you round.
 * either answer is wrong some of the time. Hours and minutes have no such
 * calendar meaning, so they divide.
 */
function distance(unit: CountdownUnit, target: Date, now: Date): number {
	if (unit === "day") {
		return Math.round((startOfDay(target).getTime() - startOfDay(now).getTime()) / UNIT_MS.day);
	}
	// Truncated, not floored: half an hour before the deadline is "还剩 0 小时",
	// not "已过去 1 小时". Flooring a negative rounds away from zero.
	return Math.trunc((target.getTime() - now.getTime()) / UNIT_MS[unit]);
}

/**
 * Read a countdown against its target.
 *
 * A countdown whose target has passed flips to counting up rather than showing
 * a negative number or freezing at zero: "已过去 3 天" is the useful thing to
 * know about a deadline you missed. A stopwatch whose target is still ahead
 * does the same the other way ("还有 2 天").
 */
export function readCountdown(
	mode: string,
	unit: string,
	target: Date,
	now: Date,
): CountdownRead {
	const kind: CountdownUnit = (COUNTDOWN_UNITS as readonly string[]).includes(unit)
		? (unit as CountdownUnit)
		: "day";

	const signed = distance(kind, target, now);
	const behind = signed < 0;
	// A countdown looks forward, a stopwatch looks back; whichever the mode, the
	// caption follows the sign so the number never has to carry a minus. Exactly
	// zero counts as "now", not as "already gone".
	const caption = behind
		? t("已过去", "since")
		: mode === "up"
			? t("还有", "in")
			: t("还剩", "left");

	return {
		value: Math.abs(signed),
		unitLabel: UNIT_LABELS[kind],
		caption,
		expired: mode !== "up" && behind,
	};
}

/** How often the reading can change, so the node only re-renders that often. */
export function countdownIntervalMs(unit: string): number {
	if (unit === "minute") return 1_000;
	if (unit === "hour") return 30_000;
	return 60_000;
}
