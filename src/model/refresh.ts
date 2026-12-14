/**
 * Collecting a burst of events into one run.
 *
 * A vault change rarely arrives alone: a sync that adds twenty notes fires
 * twenty `create` events, and the metadata cache reports each of them again a
 * moment later. To a panel every one of them means the same thing: what is on
 * screen is now old. So running per event would re-read the whole vault twenty
 * times to produce twenty identical results. The events are collected instead,
 * and the run happens once, after they stop.
 *
 * The timer is injected rather than reached for, so the behaviour can be tested
 * without waiting for wall-clock time to pass, and so a caller can hand in a
 * scheduler other than the window's.
 */

export interface Scheduler {
	/** Run `run` after `delayMs`; the handle comes back for `clear`. */
	set(delayMs: number, run: () => void): unknown;
	clear(handle: unknown): void;
}

export class Coalescer {
	private handle: unknown = null;
	private readonly delayMs: number;
	private readonly run: () => void;
	private readonly scheduler: Scheduler;

	constructor(delayMs: number, run: () => void, scheduler: Scheduler) {
		this.delayMs = delayMs;
		this.run = run;
		this.scheduler = scheduler;
	}

	/**
	 * Ask for a run `delayMs` after the last call to this method.
	 *
	 * Asking again pushes the run further out, which is the point: a long burst
	 * of changes is one run at the end of it, not one in the middle.
	 */
	schedule(): void {
		this.cancel();
		this.handle = this.scheduler.set(this.delayMs, () => {
			// Cleared before the run, so a `schedule()` from inside it starts a
			// fresh timer instead of being swallowed by the one that is ending.
			this.handle = null;
			this.run();
		});
	}

	/** Drop a pending run, for a view that is going away and cannot draw. */
	cancel(): void {
		if (this.handle === null) return;
		this.scheduler.clear(this.handle);
		this.handle = null;
	}
}
