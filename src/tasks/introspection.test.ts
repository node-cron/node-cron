import { vi } from 'vitest';
import { InlineScheduledTask } from './inline-scheduled-task';

describe('task introspection', function () {
  describe('getPattern', function () {
    it('returns the original cron expression', function () {
      const task = new InlineScheduledTask('0 0 12 * * *', () => {});
      expect(task.getPattern()).toBe('0 0 12 * * *');
    });
  });

  describe('match', function () {
    it('reports whether a date matches the expression', function () {
      const task = new InlineScheduledTask('0 0 12 * * *', () => {}, { timezone: 'Etc/UTC' });
      expect(task.match(new Date('2025-06-15T12:00:00Z'))).toBe(true);
      expect(task.match(new Date('2025-06-15T12:00:01Z'))).toBe(false);
    });
  });

  describe('getNextRuns', function () {
    it('returns the next N runs, strictly increasing, each matching', function () {
      const task = new InlineScheduledTask('0 0 12 * * *', () => {}, { timezone: 'Etc/UTC' });
      const runs = task.getNextRuns(3);
      expect(runs).toHaveLength(3);
      for (let i = 0; i < runs.length; i++) {
        expect(task.match(runs[i])).toBe(true);
        if (i > 0) expect(runs[i].getTime()).toBeGreaterThan(runs[i - 1].getTime());
      }
    });

    it('returns an empty array for a non-positive count', function () {
      const task = new InlineScheduledTask('0 0 12 * * *', () => {});
      expect(task.getNextRuns(0)).toEqual([]);
    });
  });

  describe('msToNext', function () {
    it('returns the milliseconds until the next run when started', function () {
      const task = new InlineScheduledTask('0 0 12 * * *', () => {}, { timezone: 'Etc/UTC' });
      task.start();
      const ms = task.msToNext();
      expect(ms).not.toBeNull();
      expect(ms as number).toBeGreaterThan(0);
      expect(Math.abs((ms as number) - ((task.getNextRun() as Date).getTime() - Date.now()))).toBeLessThanOrEqual(1000);
      task.stop();
    });

    it('returns null when the task is stopped', function () {
      const task = new InlineScheduledTask('0 0 12 * * *', () => {});
      expect(task.msToNext()).toBeNull();
    });

    it('returns null once the task is destroyed', function () {
      const task = new InlineScheduledTask('0 0 12 * * *', () => {}, { timezone: 'Etc/UTC' });
      task.start();
      task.destroy();
      expect(task.getNextRun()).toBeNull();
      expect(task.msToNext()).toBeNull();
    });
  });

  describe('isBusy', function () {
    it('is false when the task is not executing', function () {
      const task = new InlineScheduledTask('0 0 12 * * *', () => {});
      expect(task.isBusy()).toBe(false);
    });

    it('is true while an execution is in progress', async function () {
      // Gate the handler so the assertion is deterministic: wait for a run to
      // actually start (via the event), check, then release it — no reliance on
      // sampling at the right millisecond.
      let release!: () => void;
      const gate = new Promise<void>((r) => { release = r; });
      const task = new InlineScheduledTask('* * * * * *', async () => { await gate; });
      const started = new Promise<void>((r) => task.on('execution:started', () => r()));

      task.start();
      await started;
      expect(task.isBusy()).toBe(true);

      release();
      task.stop();
    });

    it('stays false for a manually invoked run (execute() is outside the lifecycle)', async function () {
      // execute() runs with reason 'invoked' and deliberately stays outside the
      // state machine, so it must NOT flip getStatus()/isBusy(). isExecuting()
      // is the separate signal that does reflect it (see below).
      let release!: () => void;
      const gate = new Promise<void>((r) => { release = r; });
      const task = new InlineScheduledTask('0 0 12 * * *', async () => { await gate; });
      const started = new Promise<void>((r) => task.on('execution:started', () => r()));

      task.start();
      task.execute();
      await started;
      expect(task.isBusy()).toBe(false);
      expect(task.getStatus()).toBe('idle');

      release();
      task.stop();
    });
  });

  describe('isExecuting', function () {
    it('is true while a manually invoked run is in progress, without touching lifecycle state', async function () {
      // Gate the handler, fire execute() without awaiting, wait for the run to
      // start, then assert isExecuting() sees it while isBusy()/getStatus() do
      // not: the manual run is tracked separately from the lifecycle state.
      let release!: () => void;
      const gate = new Promise<void>((r) => { release = r; });
      const task = new InlineScheduledTask('0 0 12 * * *', async () => { await gate; });
      const started = new Promise<void>((r) => task.on('execution:started', () => r()));

      task.start();
      task.execute();
      await started;
      expect(task.isExecuting()).toBe(true);
      expect(task.isBusy()).toBe(false);
      expect(task.getStatus()).toBe('idle');

      const finished = new Promise<void>((r) => task.on('execution:finished', () => r()));
      release();
      await finished;
      expect(task.isExecuting()).toBe(false);
      task.stop();
    });

    it('is already true inside an execution:started listener of a manual run', async function () {
      const task = new InlineScheduledTask('0 0 12 * * *', () => {});
      const seen: boolean[] = [];
      task.on('execution:started', () => { seen.push(task.isExecuting()); });

      let ids: string[] = [];
      task.on('execution:started', () => { ids = task.activeRunIds(); });

      await task.execute();

      expect(ids).toHaveLength(1);
      expect(task.activeRunIds()).toEqual([]);
      expect(seen).toEqual([true]);
      expect(task.isExecuting()).toBe(false);
    });

    it('is false after stop() cancels a run waiting on maxRandomDelay', async function () {
      vi.useFakeTimers();
      vi.spyOn(Math, 'random').mockReturnValue(0.5);
      try {
        const task = new InlineScheduledTask('* * * * * *', () => {}, { maxRandomDelay: 60000 });
        task.start();
        await vi.advanceTimersByTimeAsync(1000);
        expect(task.isExecuting()).toBe(true);

        task.stop();
        expect(task.isExecuting()).toBe(false);
      } finally {
        vi.restoreAllMocks();
        vi.useRealTimers();
      }
    });

    it('keeps a scheduled run as running when an overlapping manual run fails', async function () {
      let release!: () => void;
      const gate = new Promise<void>((r) => { release = r; });
      const task = new InlineScheduledTask('* * * * * *', async (context) => {
        if (context!.execution!.reason === 'invoked') throw new Error('manual failure');
        await gate;
      }, { logger: { info() {}, warn() {}, error() {}, debug() {} } });
      const started = new Promise<void>((r) => task.on('execution:started', () => r()));

      task.start();
      await started;
      await expect(task.execute()).rejects.toThrow('manual failure');

      expect(task.getStatus()).toBe('running');
      expect(task.isExecuting()).toBe(true);

      release();
      task.stop();
    });

    it('is true during a scheduled run too', async function () {
      let release!: () => void;
      const gate = new Promise<void>((r) => { release = r; });
      const task = new InlineScheduledTask('* * * * * *', async () => { await gate; });
      const started = new Promise<void>((r) => task.on('execution:started', () => r()));

      task.start();
      await started;
      expect(task.isExecuting()).toBe(true);
      expect(task.isBusy()).toBe(true);

      release();
      task.stop();
    });
  });

  describe('runsLeft', function () {
    it('returns the remaining executions when maxExecutions is set', function () {
      const task = new InlineScheduledTask('* * * * * *', () => {}, { maxExecutions: 3 });
      expect(task.runsLeft()).toBe(3);
    });

    it('returns undefined when maxExecutions is not set', function () {
      const task = new InlineScheduledTask('* * * * * *', () => {});
      expect(task.runsLeft()).toBeUndefined();
    });
  });

  describe('lastRun', function () {
    it('returns null before the first execution', function () {
      const task = new InlineScheduledTask('* * * * * *', () => {});
      expect(task.lastRun()).toBeNull();
    });

    it('returns the execution date and result after a successful run', async function () {
      const task = new InlineScheduledTask('* * * * * *', () => 'done');
      await task.execute();

      const last = task.lastRun();
      expect(last).not.toBeNull();
      expect(last!.date).toBeInstanceOf(Date);
      expect(last!.result).toBe('done');
      expect(last!.error).toBeUndefined();
    });

    it('returns the execution date and error after a failing run', async function () {
      const boom = new Error('boom');
      const task = new InlineScheduledTask('* * * * * *', () => { throw boom; });
      try {
        await task.execute();
      } catch {
        // execute() rejects on failure; lastRun must still be recorded.
      }

      const last = task.lastRun();
      expect(last).not.toBeNull();
      expect(last!.date).toBeInstanceOf(Date);
      expect(last!.error).toBe(boom);
      expect(last!.result).toBeUndefined();
    });

    it('reflects the actual execution time, not a tick check', async function () {
      // Delay the task so its real run finishes well after the task was created.
      // The recorded date must track the actual run, not an earlier tick check.
      const task = new InlineScheduledTask('* * * * * *', async () => {
        await new Promise((r) => setTimeout(r, 50));
      });

      const before = Date.now();
      await task.execute();
      const after = Date.now();

      const last = task.lastRun();
      expect(last).not.toBeNull();
      const ranAt = last!.date.getTime();
      expect(ranAt).toBeGreaterThanOrEqual(before);
      expect(ranAt).toBeLessThanOrEqual(after);
    });

    it('updates to the most recent execution on each run', async function () {
      let value = 'first';
      const task = new InlineScheduledTask('* * * * * *', () => value);

      await task.execute();
      expect(task.lastRun()!.result).toBe('first');

      value = 'second';
      await task.execute();
      expect(task.lastRun()!.result).toBe('second');
    });
  });
});

describe('lastRun for falsy rejection reasons', () => {
    it.each([undefined, null, false, 0, ''])('records rejection %s as an error rather than a success', async (reason) => {
        const task = new InlineScheduledTask('* * * * * *', () => Promise.reject(reason), {logger: {error() {}, warn() {}, info() {}, debug() {}}});
        await expect(task.execute()).rejects.toBe(reason);
        const last = task.lastRun()!;
        expect(Object.prototype.hasOwnProperty.call(last, 'error')).toBe(true);
        expect(last.error).toBe(reason);
        expect(Object.prototype.hasOwnProperty.call(last, 'result')).toBe(false);
    });
});
