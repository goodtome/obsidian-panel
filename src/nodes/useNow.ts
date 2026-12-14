import { useEffect, useRef, useState } from "react";

import { sameDay } from "../model/dates.ts";
import { VisibleTicker } from "../model/ticker.ts";
import type { IntervalScheduler } from "../model/ticker.ts";

/** How often a day-based widget looks to see whether the day has turned. */
const DAY_CHECK_MS = 60_000;

const windowIntervals: IntervalScheduler = {
	every: (delayMs, run) => window.setInterval(run, delayMs),
	stop: (handle) => window.clearInterval(handle as number),
};

/**
 * Run `tick` on an interval, but only while the window is on screen.
 *
 * `tick` is read through a ref so a caller can pass a fresh closure on every
 * render without re-arming the timer. The interval belongs to the cadence, not
 * to whatever the last render closed over.
 */
function useVisibleInterval(delayMs: number, tick: () => void): void {
	const latest = useRef(tick);
	useEffect(() => {
		latest.current = tick;
	});

	useEffect(() => {
		const ticker = new VisibleTicker(delayMs, () => latest.current(), windowIntervals);
		const sync = () => ticker.setVisible(!document.hidden);

		sync();
		document.addEventListener("visibilitychange", sync);
		return () => {
			document.removeEventListener("visibilitychange", sync);
			ticker.stop();
		};
	}, [delayMs]);
}

/**
 * A `Date` that re-renders on an interval.
 *
 * Nothing ticks while the window is hidden: a dashboard left open behind another
 * app would otherwise wake the renderer every second to move a clock nobody can
 * see. See `VisibleTicker`.
 *
 * Each ticking node keeps its own timer. That is deliberate: a panel has a
 * handful of clocks, and a shared ticker would be a module-level subscriber
 * list to get wrong for no measurable gain.
 */
export function useNow(intervalMs: number): Date {
	const [now, setNow] = useState(() => new Date());

	useVisibleInterval(intervalMs, () => setNow(new Date()));

	return now;
}

/**
 * A `Date` that only changes when the local day does.
 *
 * For the widgets that read a day and nothing finer, the calendar's "today",
 * the profile's day count, a fresh `Date` every minute is a re-render that
 * cannot change a pixel, and for the calendar it is a walk of the whole vault to
 * redraw a grid that has not moved. The check still happens every minute, so
 * midnight is noticed just as promptly; the state is only replaced once the day
 * has actually turned, and returning the same object is what tells React there
 * is nothing to draw.
 *
 * A day is also the finest thing that can change while the window is hidden, and
 * coming back into view re-checks at once, so a panel left open overnight shows
 * the new day the moment it is looked at.
 */
export function useToday(): Date {
	const [today, setToday] = useState(() => new Date());

	useVisibleInterval(DAY_CHECK_MS, () =>
		setToday((current) => {
			const now = new Date();
			return sameDay(current, now) ? current : now;
		}),
	);

	return today;
}
