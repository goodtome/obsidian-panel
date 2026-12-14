import assert from "node:assert/strict";
import test from "node:test";

import { VisibleTicker } from "../src/model/ticker.ts";
import type { IntervalScheduler } from "../src/model/ticker.ts";

/**
 * An interval scheduler whose timers only fire when the test says so.
 *
 * Unlike the coalescer's fake, firing does not clear the map: an interval stays
 * armed, so a test that fires twice is asking the same timer twice.
 */
function fakeIntervals() {
	let next = 1;
	const timers = new Map<number, () => void>();
	const delays: number[] = [];

	const scheduler: IntervalScheduler = {
		every(delayMs, run) {
			delays.push(delayMs);
			const id = next++;
			timers.set(id, run);
			return id;
		},
		stop(handle) {
			timers.delete(handle as number);
		},
	};

	return {
		scheduler,
		delays,
		get live(): number {
			return timers.size;
		},
		fire(): void {
			for (const run of [...timers.values()]) run();
		},
	};
}

test("a visible ticker runs at once and then on every interval", () => {
	const timers = fakeIntervals();
	let runs = 0;
	const ticker = new VisibleTicker(1000, () => (runs += 1), timers.scheduler);

	ticker.setVisible(true);
	assert.equal(runs, 1, "the first draw is not a second late");

	timers.fire();
	timers.fire();
	assert.equal(runs, 3);
});

test("the scheduler is asked for the delay it was built with", () => {
	const timers = fakeIntervals();
	new VisibleTicker(60_000, () => undefined, timers.scheduler).setVisible(true);
	assert.deepEqual(timers.delays, [60_000]);
});

test("a hidden ticker arms nothing and runs nothing", () => {
	const timers = fakeIntervals();
	let runs = 0;
	const ticker = new VisibleTicker(1000, () => (runs += 1), timers.scheduler);

	ticker.setVisible(false);

	assert.equal(timers.live, 0);
	timers.fire();
	assert.equal(runs, 0);
});

test("going hidden stops the timer it had", () => {
	const timers = fakeIntervals();
	let runs = 0;
	const ticker = new VisibleTicker(1000, () => (runs += 1), timers.scheduler);

	ticker.setVisible(true);
	ticker.setVisible(false);

	assert.equal(timers.live, 0);
	timers.fire();
	assert.equal(runs, 1, "the tick that was armed before is gone");
});

test("coming back runs once at once and arms a fresh timer", () => {
	const timers = fakeIntervals();
	let runs = 0;
	const ticker = new VisibleTicker(1000, () => (runs += 1), timers.scheduler);

	ticker.setVisible(false);
	ticker.setVisible(true);
	assert.equal(runs, 1, "the time that passed while hidden is the one to show");
	assert.equal(timers.live, 1);

	timers.fire();
	assert.equal(runs, 2);
});

test("re-arming does not leave the old timer behind", () => {
	const timers = fakeIntervals();
	let runs = 0;
	const ticker = new VisibleTicker(1000, () => (runs += 1), timers.scheduler);

	ticker.setVisible(true);
	ticker.setVisible(true);

	assert.equal(timers.live, 1, "two timers would tick twice as often, silently");
	timers.fire();
	assert.equal(runs, 3, "one run per setVisible plus one for the fire");
});

test("stop disarms it", () => {
	const timers = fakeIntervals();
	let runs = 0;
	const ticker = new VisibleTicker(1000, () => (runs += 1), timers.scheduler);

	ticker.setVisible(true);
	ticker.stop();

	assert.equal(timers.live, 0);
	timers.fire();
	assert.equal(runs, 1);

	// Unmounting twice is not a reason to throw.
	ticker.stop();
});
