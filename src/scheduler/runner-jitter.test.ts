import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Runner } from './runner';
import { TimeMatcher } from '../time/time-matcher';

// maxRandomDelay is longer than the interval here, so several runs wait on
// their random delay at the same time.
describe('several runs waiting on maxRandomDelay', function () {
  const maxRandomDelay = 10000;
  let runner: Runner;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
  });

  afterEach(() => {
    runner.stop();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('stop() cancels all of them', async function () {
    const onMatch = vi.fn();
    runner = new Runner(new TimeMatcher('* * * * * *'), onMatch, { maxRandomDelay });

    runner.start();
    await vi.advanceTimersByTimeAsync(3000);
    // three pending runs plus the heartbeat
    expect(vi.getTimerCount()).toBe(4);

    runner.stop();
    expect(vi.getTimerCount()).toBe(0);

    await vi.advanceTimersByTimeAsync(maxRandomDelay);
    expect(onMatch).not.toHaveBeenCalled();
  });

  it('stop() settles a cancelled run so the coordinator can release it', async function () {
    const onMatch = vi.fn();
    const onComplete = vi.fn();
    runner = new Runner(new TimeMatcher('* * * * * *'), onMatch, {
      maxRandomDelay,
      coordinatorKeyPrefix: 'job',
      runCoordinator: {
        shouldRun: () => true,
        onComplete,
      },
    });

    runner.start();
    // The 1s slot is elected and then waits out its 5s random delay.
    await vi.advanceTimersByTimeAsync(1000);
    expect(onMatch).not.toHaveBeenCalled();

    runner.stop();
    await vi.advanceTimersByTimeAsync(maxRandomDelay);

    expect(onMatch).not.toHaveBeenCalled();
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith('job:2026-01-01T00:00:01.000Z');
  });

  it('stop() releases the lease of every pending run', async function () {
    const released: string[] = [];
    runner = new Runner(new TimeMatcher('* * * * * *'), vi.fn(), {
      maxRandomDelay,
      coordinatorKeyPrefix: 'job',
      runCoordinator: { shouldRun: () => true, onComplete: (key) => { released.push(key); } },
    });

    runner.start();
    await vi.advanceTimersByTimeAsync(3000);
    runner.stop();
    await vi.advanceTimersByTimeAsync(0);

    expect(released).toEqual([1, 2, 3].map(second => `job:2026-01-01T00:00:0${second}.000Z`));
  });

  it('runs each of them once and stops tracking it', async function () {
    const onMatch = vi.fn();
    runner = new Runner(new TimeMatcher('* * * * * *'), onMatch, { maxRandomDelay });

    runner.start();
    // Slots at 1s..8s, each delayed by 5s: 1s, 2s and 3s have run by now.
    await vi.advanceTimersByTimeAsync(8000);

    expect(onMatch).toHaveBeenCalledTimes(3);
    expect((runner as any).jitterTimeouts.size).toBe(5);
  });

  it('setUnref() applies to all of them', async function () {
    const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');
    runner = new Runner(new TimeMatcher('* * * * * *'), vi.fn(), { maxRandomDelay });

    runner.start();
    await vi.advanceTimersByTimeAsync(3000);
    // Only the random delays last 5s (0.5 * maxRandomDelay); the heartbeat takes 1s.
    const pending = setTimeoutSpy.mock.results
      .filter((_, i) => setTimeoutSpy.mock.calls[i][1] === 5000)
      .map(result => result.value as NodeJS.Timeout);
    expect(pending.map(timeout => timeout.hasRef())).toEqual([true, true, true]);

    runner.setUnref(true);
    expect(pending.map(timeout => timeout.hasRef())).toEqual([false, false, false]);

    runner.setUnref(false);
    expect(pending.map(timeout => timeout.hasRef())).toEqual([true, true, true]);
  });
});
