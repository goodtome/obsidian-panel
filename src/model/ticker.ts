/**
 * A repeating tick that stops while nobody can see it.
 *
 * A panel is usually left open in a tab behind something else, and its clocks
 * would otherwise keep waking the renderer to update a screen nobody is looking
 * at. Three of them every second, the rest every minute. Chromium's own
 * background throttling stretches such a timer rather than stopping it, so the
 * decision has to be made here.
 *
 * Split from the hook that uses it the same way `Coalescer` is split from the
 * view: the scheduler and the visibility both come in from outside, so the
 * parts that are easy to get subtly wrong, a hidden window arming nothing,
 * coming back ticking at once rather than up to a second late, a re-arm not
 * leaving the old timer behind, are covered by tests.
 */

export interface IntervalScheduler {
	every(delayMs: number, run: () => void): unknown;
	stop(handle: unknown): void;
}

export class VisibleTicker {
	private handle: unknown = null;
	private readonly delayMs: number;
	private readonly run: () => void;
	private readonly scheduler: IntervalScheduler;

	constructor(delayMs: number, run: () => void, scheduler: IntervalScheduler) {
		this.delayMs = delayMs;
		this.run = run;
		this.scheduler = scheduler;
	}

	/**
	 * Arm or disarm to match what the screen can show.
	 *
	 * Called once on mount and again on every visibility change. Coming back into
	 * view runs once immediately, so the first thing drawn is the time now rather
	 * than the time from when the window went away.
	 */
	setVisible(visible: boolean): void {
		// Disarm first either way: a re-arm that left the old timer running would
		// tick twice as often from then on, and nothing would ever say so.
		this.stop();
		if (!visible) return;
		this.run();
		this.handle = this.scheduler.every(this.delayMs, this.run);
	}

	stop(): void {
		if (this.handle === null) return;
		this.scheduler.stop(this.handle);
		this.handle = null;
	}
}
