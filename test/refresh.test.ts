import assert from "node:assert/strict";
import test from "node:test";

import { Coalescer } from "../src/model/refresh.ts";
import type { Scheduler } from "../src/model/refresh.ts";

/** A scheduler whose timers only fire when the test says so. */
function fakeTimers() {
	let next = 1;
	const timers = new Map<number, () => void>();
	const delays: number[] = [];

	const scheduler: Scheduler = {
		set(delayMs, run) {
			delays.push(delayMs);
			const id = next++;
			timers.set(id, run);
			return id;
		},
		clear(handle) {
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
			const pending = [...timers.values()];
			timers.clear();
			for (const run of pending) run();
		},
	};
}

test("a scheduled run waits for its timer", () => {
	const timers = fakeTimers();
	let runs = 0;
	const coalescer = new Coalescer(400, () => (runs += 1), timers.scheduler);

	coalescer.schedule();
	assert.equal(runs, 0, "nothing runs on the way in");
	assert.equal(timers.live, 1);

	timers.fire();
	assert.equal(runs, 1);
	assert.equal(timers.live, 0);
});

test("a burst of changes is one run", () => {
	const timers = fakeTimers();
	let runs = 0;
	const coalescer = new Coalescer(400, () => (runs += 1), timers.scheduler);

	coalescer.schedule();
	coalescer.schedule();
	coalescer.schedule();

	assert.equal(timers.live, 1, "the earlier timers are dropped, not stacked");
	timers.fire();
	assert.equal(runs, 1);
});

test("the scheduler is asked for the delay it was built with", () => {
	const timers = fakeTimers();
	new Coalescer(250, () => undefined, timers.scheduler).schedule();
	assert.deepEqual(timers.delays, [250]);
});

test("it can be asked again after a run", () => {
	const timers = fakeTimers();
	let runs = 0;
	const coalescer = new Coalescer(400, () => (runs += 1), timers.scheduler);

	coalescer.schedule();
	timers.fire();
	coalescer.schedule();
	timers.fire();

	assert.equal(runs, 2);
});

test("cancel drops the pending run", () => {
	const timers = fakeTimers();
	let runs = 0;
	const coalescer = new Coalescer(400, () => (runs += 1), timers.scheduler);

	coalescer.schedule();
	coalescer.cancel();

	assert.equal(timers.live, 0);
	timers.fire();
	assert.equal(runs, 0);
});

test("cancelling with nothing pending does nothing", () => {
	const timers = fakeTimers();
	const coalescer = new Coalescer(400, () => undefined, timers.scheduler);

	coalescer.cancel();
	coalescer.cancel();

	assert.equal(timers.live, 0);
});

test("a run that schedules another starts a fresh timer", () => {
	const timers = fakeTimers();
	let runs = 0;
	const coalescer = new Coalescer(400, () => {
		runs += 1;
		if (runs === 1) coalescer.schedule();
	}, timers.scheduler);

	coalescer.schedule();
	timers.fire();

	assert.equal(runs, 1);
	assert.equal(timers.live, 1, "the run's own schedule is not swallowed by the one that ended");

	timers.fire();
	assert.equal(runs, 2);
});
