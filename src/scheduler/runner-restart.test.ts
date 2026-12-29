import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Runner } from './runner';
import { TimeMatcher } from '../time/time-matcher';

describe('noOverlap after stop() and start()', function () {
  let runner: Runner;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
  });

  afterEach(() => {
    runner.stop();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('keeps blocking new runs until the one in progress finishes', async function () {
    const onMatch = vi.fn(() => new Promise(resolve => setTimeout(resolve, 3500)));
    const onOverlap = vi.fn();
    runner = new Runner(new TimeMatcher('* * * * * *'), onMatch, {
      noOverlap: true, onOverlap, logger: { warn: vi.fn() } as any
    });

    runner.start();
    await vi.advanceTimersByTimeAsync(1200);
    runner.stop();
    runner.start();

    // The first run lasts from 1s to 4.5s, so 2s, 3s and 4s are blocked.
    await vi.advanceTimersByTimeAsync(3000);
    expect(onMatch).toHaveBeenCalledTimes(1);
    expect(onOverlap).toHaveBeenCalledTimes(3);

    await vi.advanceTimersByTimeAsync(1000);
    expect(onMatch).toHaveBeenCalledTimes(2);
  });

  it.each([false, true])('does not run a pending coordinator grant after stop (restart=%s)', async function (restart) {
    let grant!: (allowed: boolean) => void;
    const shouldRun = vi.fn()
      .mockImplementationOnce(() => new Promise<boolean>(resolve => { grant = resolve; }))
      .mockResolvedValue(true);
    const onComplete = vi.fn();
    const onMatch = vi.fn();
    runner = new Runner(new TimeMatcher('* * * * * *'), onMatch, {
      noOverlap: true, runCoordinator: { shouldRun, onComplete },
      coordinatorKeyPrefix: 'job'
    });

    runner.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(shouldRun).toHaveBeenCalledTimes(1);
    expect(onMatch).not.toHaveBeenCalled();

    runner.stop();
    if (restart) runner.start();
    grant(true);
    await vi.advanceTimersByTimeAsync(0);

    expect(onMatch).not.toHaveBeenCalled();
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith('job:2026-01-01T00:00:01.000Z');

    if (restart) {
      await vi.advanceTimersByTimeAsync(1000);
      expect(onMatch).toHaveBeenCalledTimes(1);
      expect(onComplete).toHaveBeenCalledTimes(2);
    }
  });

  it('is not blocked by a run cancelled during its random delay', async function () {
    const onMatch = vi.fn();
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    runner = new Runner(new TimeMatcher('* * * * * *'), onMatch, { noOverlap: true, maxRandomDelay: 10000 });

    runner.start();
    await vi.advanceTimersByTimeAsync(1200);
    runner.stop();
    random.mockReturnValue(0);
    runner.start();

    await vi.advanceTimersByTimeAsync(1000);
    expect(onMatch).toHaveBeenCalledTimes(1);
  });
});
