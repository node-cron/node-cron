import { dirname, resolve as resolvePath } from 'path';
import { fileURLToPath } from 'url';
import { fork, ChildProcess} from 'child_process';

import { Execution, LastRun, ScheduledTask, TaskContext, TaskEvent, TaskOptions } from '../scheduled-task';
import { createID } from '../../create-id';
import { EventEmitter } from 'events';
import { StateMachine } from '../state-machine';
import { LocalizedTime } from '../../time/localized-time';
import logger, { Logger } from '../../logger';
import { TimeMatcher } from '../../time/time-matcher';
import { RunCoordinator, SkipReason, resolveRunCoordinator } from '../../coordinator/run-coordinator';

// fileURLToPath(import.meta.url) works on every ESM-capable Node (unlike
// import.meta.dirname, which requires >= 20.11). The CJS build rewrites it to
// __filename.
const daemonPath = resolvePath(dirname(fileURLToPath(import.meta.url)), 'daemon.js');

class TaskEmitter extends EventEmitter{}

// Real events always carry an id; the fallback only keeps tracking sane for a
// malformed one instead of throwing.
const executionKey = (execution?: Execution): string => execution?.id ?? '';

class BackgroundScheduledTask implements ScheduledTask{
  emitter: TaskEmitter;
  id: string;
  name: string;
  cronExpression: any;
  taskPath: any;
  options?: any;
  forkProcess?: ChildProcess;
  stateMachine: StateMachine;
  logger: Logger;
  suppressMissedWarning: boolean;
  timeMatcher: TimeMatcher;
  runCount: number;
  // The run coordinator lives here in the parent (it cannot cross the fork). The
  // daemon asks over IPC and this process runs the real coordinator.
  runCoordinator?: RunCoordinator;
  // The last actual execution, mirrored in the parent from the daemon's
  // forwarded finished/failed events.
  private _lastRun: LastRun | null = null;
  // Runs currently in flight, keyed by execution id. Tracked separately from
  // stateMachine.state, which a 'task:stopped' message overwrites before the
  // kill decision runs, hiding whether a run is still live. A map (not a
  // boolean) because runs can overlap: the first to finish must not hide the
  // others. Keyed by id so a duplicated or lost event cannot leave it skewed.
  private inFlight = new Map<string, Execution>();
  private killPending = false;
  private awaitingDestroy = false;
  private pendingKillCleanup?: () => void;
  // Set right before we kill the fork ourselves, so the 'exit' handler can
  // tell an intentional teardown from the daemon dying on its own.
  private killRequested = false;
  // A resume() timed out while its daemon was kept alive to finish a run. The
  // daemon may still answer it later, after start() was already rejected.
  private resumeAbandoned = false;
  // Memoizes an in-flight start() so a concurrent caller awaits the same
  // handshake instead of seeing forkProcess set and resolving early, before
  // the daemon has actually loaded the task.
  private startPromise?: Promise<void>;

  constructor(cronExpression: string, taskPath: string, options?: TaskOptions){
    this.cronExpression = cronExpression;
    this.taskPath = taskPath;
    this.options = options;
    this.id = createID();
    this.name = options?.name || this.id;
    this.emitter = new TaskEmitter();
    this.stateMachine = new StateMachine('stopped');
    // The execution count lives in the daemon; mirror it here from the forwarded
    // events so runsLeft() works across the process boundary.
    this.timeMatcher = new TimeMatcher(cronExpression, options?.timezone);
    this.runCount = 0;
    // Only scheduled fires count toward maxExecutions; a manual execute() must
    // not (see runner.ts execute()).
    this.on('execution:started', (context) => {
      if (context?.execution?.reason === 'scheduled') this.runCount++;
      this.inFlight.set(executionKey(context?.execution), context?.execution ?? ({ reason: 'scheduled' } as Execution));
    });
    // Mirror the last actual execution from the daemon's events. Both carry the
    // execution's own timestamps, so lastRun reflects the real run time.
    this.on('execution:finished', (context) => { this.inFlight.delete(executionKey(context.execution)); this.recordLastRun(context.execution); });
    this.on('execution:failed', (context) => { this.inFlight.delete(executionKey(context.execution)); this.recordLastRun(context.execution); });
    // The logger lives in the parent process: it cannot cross the fork
    // boundary. The daemon runs with a no-op logger and forwards events, and
    // this process logs from those events using the configured logger.
    this.logger = options?.logger || logger;
    this.suppressMissedWarning = options?.suppressMissedWarning || false;
    this.runCoordinator = options?.distributed ? resolveRunCoordinator(options?.runCoordinator) : undefined;

    this.on('task:stopped', () => {
      this.killForkWhenSettled();
      // Destroyed is terminal; a stray stop must not attempt to leave it.
      if (this.stateMachine.state !== 'destroyed') {
        this.stateMachine.changeState('stopped');
      }
    });

    this.on('task:destroyed', () => {
      this.awaitingDestroy = false;
      this.killForkWhenSettled();
      this.stateMachine.changeState('destroyed');
    });

    // The daemon destroys its task once maxExecutions is reached. Keep it alive
    // until task:destroyed arrives, as destroy() does. Overlapping runs can
    // report the limit again after that.
    this.on('execution:maxReached', () => {
      if (this.stateMachine.state !== 'destroyed') this.awaitingDestroy = true;
    });
  }

  getNextRun(): Date | null {
    if (this.stateMachine.state !== 'stopped' && this.stateMachine.state !== 'destroyed'){
      return this.timeMatcher.getNextMatch(new Date());
    }
    return null;
  }

  getNextRuns(count: number): Date[] {
    const runs: Date[] = [];
    let from = new Date();
    for (let i = 0; i < count; i++) {
      from = this.timeMatcher.getNextMatch(from);
      runs.push(from);
    }
    return runs;
  }

  match(date: Date): boolean {
    return this.timeMatcher.match(date);
  }

  msToNext(): number | null {
    const next = this.getNextRun();
    return next ? next.getTime() - Date.now() : null;
  }

  isBusy(): boolean {
    return this.getStatus() === 'running';
  }

  isExecuting(): boolean {
    return this.inFlight.size > 0;
  }

  runsLeft(): number | undefined {
    if (this.options?.maxExecutions == null) return undefined;
    return Math.max(0, this.options.maxExecutions - this.runCount);
  }

  getPattern(): string {
    return this.cronExpression;
  }

  lastRun(): LastRun | null {
    return this._lastRun;
  }

  // Record the last actual execution from a forwarded event. Timestamps may
  // arrive as ISO strings over IPC, so coerce them back to Date and prefer the
  // execution's own finish/start time over any tick check.
  private recordLastRun(execution?: Execution){
    if (!execution) return;
    const raw = execution.finishedAt ?? execution.startedAt;
    const date = raw ? new Date(raw) : new Date();
    const lastRun: LastRun = { date };
    if (execution.error) {
      lastRun.error = execution.error;
    } else {
      lastRun.result = execution.result;
    }
    this._lastRun = lastRun;
  }

  // Defers the kill until an in-flight run settles, so 'task:stopped' does not
  // abort it mid-execution. A truly stuck daemon is still force-killed by the
  // caller's stop()/destroy() timeout.
  private killForkWhenSettled(): void {
    // destroy() first emits task:stopped in the daemon. Keep it alive until
    // task:destroyed arrives, even if the current execution finishes first.
    if (this.awaitingDestroy) return;
    if (!this.forkProcess) return;

    if (this.inFlight.size === 0) {
      this.killFork();
      return;
    }

    if (this.killPending) return;
    this.killPending = true;

    // Runs can overlap, so keep listening until the last one settles.
    const onSettled = () => this.killForkWhenSettled();

    this.on('execution:finished', onSettled);
    this.on('execution:failed', onSettled);

    this.pendingKillCleanup = () => {
      this.off('execution:finished', onSettled);
      this.off('execution:failed', onSettled);
    };
  }

  private clearPendingKillWait(): void {
    this.pendingKillCleanup?.();
    this.pendingKillCleanup = undefined;
    this.killPending = false;
  }

  private killFork(): void {
    this.clearPendingKillWait();
    this.killRequested = true;
    this.forkProcess?.kill();
    this.forkProcess = undefined;
    // The runs die with the daemon and will never report back.
    this.inFlight.clear();
  }

  // The daemon died on its own after a successful start (crash, OOM-kill, an
  // outside SIGKILL). Nothing else would ever notice: the task would stay
  // 'running'/'idle' forever with no event and a hung execute(). Correct the
  // state, fail any in-flight execution, and surface it as 'task:failed'.
  private handleUnexpectedExit(code: number | null, signal: NodeJS.Signals | null): void {
    this.clearPendingKillWait();
    const erro = new Error(`daemon exited unexpectedly (code ${code}, signal ${signal})`);
    this.logger.error(erro);

    // Fail every run that was in flight: the daemon took them all down.
    for (const inFlight of [...this.inFlight.values()]) {
      const execution: Execution = { ...inFlight, error: erro, finishedAt: new Date() };
      this.emitter.emit('execution:failed', this.createContext(new Date(), execution));
    }
    this.inFlight.clear();

    try {
      this.stateMachine.changeState('stopped');
    } catch (err) {
      // A race (e.g. destroy() already moved us to 'destroyed') can make this
      // transition invalid; that state is already terminal, so just log it.
      this.logger.error(err as Error);
    }

    const context = this.createContext(new Date());
    context.error = erro;
    // A task:failed listener may call start() synchronously.
    this.forkProcess = undefined;
    this.emitter.emit('task:failed', context);
  }

  start(): Promise<void> {
    // A destroyed task has no daemon to (re-)start; treat it as a safe no-op.
    if (this.stateMachine.state === 'destroyed') {
      return Promise.resolve();
    }

    // A concurrent caller must await the same handshake, not resolve early:
    // forkProcess is assigned synchronously below, before the daemon has
    // actually loaded the task.
    if (this.startPromise) {
      return this.startPromise;
    }

    if (this.forkProcess && !this.killPending) {
      return Promise.resolve();
    }

    this.startPromise = (this.forkProcess ? this.resume() : this.forkAndStart()).finally(() => {
      this.startPromise = undefined;
    });
    return this.startPromise;
  }

  // Restarts a stopped task whose daemon is still finishing a run: keeps that
  // daemon and re-arms its schedule instead of letting the pending kill land.
  private resume(): Promise<void> {
    this.clearPendingKillWait();
    this.resumeAbandoned = false;

    return new Promise((resolve, reject) => {
      const startTimeout = this.options?.startTimeout ?? 5000;

      const cleanup = () => {
        clearTimeout(timeout);
        this.off('task:started', onStarted);
        this.off('task:failed', onFailed);
      };

      const onStarted = () => {
        cleanup();
        resolve();
      };

      const onFailed = (context: TaskContext) => {
        cleanup();
        reject(context.error);
      };

      const timeout = setTimeout(() => {
        cleanup();
        // The daemon may be too busy with its run to answer. Failing to restart
        // must not abort that run, so kill it only once the run settles.
        this.resumeAbandoned = true;
        this.killForkWhenSettled();
        reject(new Error(`Start operation timed out after ${startTimeout}ms.`));
      }, startTimeout);

      this.on('task:started', onStarted);
      this.on('task:failed', onFailed);

      this.forkProcess!.send({ command: 'task:resume' });
    });
  }

  private forkAndStart(): Promise<void> {
    return new Promise((resolve, reject) => {
      const startTimeout = this.options?.startTimeout ?? 5000;

      // Any failure to start must also tear down the daemon. Otherwise a daemon
      // that loads slowly (past the timeout) stays alive and keeps running the
      // schedule on its own, leading to orphaned/duplicate executions.
      const failStart = (error: Error) => {
        clearTimeout(timeout);
        this.killFork();
        reject(error);
      };

      const timeout = setTimeout(() => {
        failStart(new Error(
          `Start operation timed out after ${startTimeout}ms. The background task file may have failed to load or taken too long to import; ` +
          `verify it runs on its own and consider increasing the \`startTimeout\` option.`
        ));
      }, startTimeout);

      // Reset per-fork so a flag left over from a previous daemon cannot
      // suppress detection of this one dying.
      this.killRequested = false;
      this.resumeAbandoned = false;
      let startSucceeded = false;

      try {
        const child = fork(daemonPath);
        this.forkProcess = child;

        this.forkProcess.on('error', (err) => {
          failStart(new Error(`Error on daemon: ${err.message}`));
        });

        this.forkProcess.on('exit', (code, signal) => {
          if (this.killRequested) {
            this.killRequested = false;
            return;
          }

          // A code-0/SIGTERM exit looks like a graceful shutdown, so it is left
          // alone here too (matches the intentional-kill case above).
          if (code !== 0 && signal !== 'SIGTERM') {
            if (startSucceeded) {
              this.handleUnexpectedExit(code, signal);
              return;
            }
            const erro = new Error(`node-cron daemon exited with code ${code || signal}`)
            this.logger.error(erro);
            failStart(erro);
          }
        });

        this.forkProcess.on('message', (message: any) => {
          // Run coordination over IPC: the daemon asks, the parent runs the
          // real coordinator and replies. Cross-fleet coordination is in the
          // shared backend (e.g. Redis); IPC only bridges child to its parent.
          if (message.type === 'coordinator:shouldRun') {
            void this.handleShouldRun(message);
            return;
          }
          if (message.type === 'coordinator:complete') {
            void this.handleComplete(message.key);
            return;
          }

          if (message.event === 'daemon:error') {
            // The daemon could not load/start the task file. Reject with the
            // real cause so the user sees what actually went wrong.
            failStart(message.jsonError ? deserializeError(message.jsonError) : new Error('Background task failed to start'));
            return;
          }

          // A killed daemon can leave messages behind in the channel. They must
          // not change the state of a task that no longer has that daemon.
          if (this.forkProcess !== child) return;

          if (message.event === 'task:started' && this.resumeAbandoned) {
            this.resumeAbandoned = false;
            child.send({ command: 'task:stop' });
            return;
          }

          if (message.jsonError) {
            if (message.context?.execution) {
              message.context.execution.error = deserializeError(message.jsonError);
              delete message.jsonError;
            }
          }
          
          // Sent on stop/destroy. A run that is no longer active must not be
          // waited for before killing the daemon, even if it was announced and
          // then cancelled during its random delay.
          if (message.activeRunIds) {
            for (const [id, run] of this.inFlight) {
              if (message.activeRunIds.includes(id)) continue;
              this.inFlight.delete(id);
              // It never executed, so it does not count toward maxExecutions.
              if (run.reason === 'scheduled') this.runCount--;
            }
          }

          if (message.context?.task?.state) {
            this.stateMachine.changeState(message.context?.task?.state);
          }
          
          if (message.context) {
            const execution = message.context?.execution;
            delete execution?.hasError;

            const context = this.createContext(new Date(message.context.date), execution, message.context.reason);

            this.logEvent(message.event, context);
            this.emitter.emit(message.event, context);
          }
        });
        
        this.once('task:started', () => {
          startSucceeded = true;
          this.stateMachine.changeState('idle');
          clearTimeout(timeout);
          resolve(undefined);
        });

        this.forkProcess.send({
          command: 'task:start',
          path: this.taskPath,
          cron: this.cronExpression,
          options: serializableOptions(this.options),
          // A new daemon must not start maxExecutions over.
          runCount: this.runCount
        });
      } catch (error) {
        failStart(error as Error);
      }
    });
  }

  stop(): Promise<void> {
    return new Promise((resolve, reject) => {
      // Mirrors the inline task: stopping a destroyed task is a safe no-op.
      if (this.stateMachine.state === 'destroyed') {
        return resolve(undefined);
      }

      if (!this.forkProcess) {
        this.emitter.emit('task:stopped');
        return resolve(undefined);
      }
      
      const timeoutId = setTimeout(() => {
        clearTimeout(timeoutId);
        this.killFork();
        reject(new Error('Stop operation timed out'))
      }, 5000);
      
      const cleanupAndResolve = () => {
        clearTimeout(timeoutId);
        this.off('task:stopped', onStopped);

        // forkProcess is cleared by killForkWhenSettled, not here, so an
        // in-flight run is not aborted mid-execution.
        resolve(undefined);
      };

      const onStopped = () => {
        cleanupAndResolve();
      };
      
      this.once('task:stopped', onStopped);
      this.forkProcess.send({
        command: 'task:stop'
      });
    });
  }

  getStatus(): string {
    return this.stateMachine.state;
  }

  unref(): void {
    if (!this.forkProcess) return;
    this.forkProcess.unref();
    // The IPC channel itself also holds the parent's event loop open.
    this.forkProcess.channel?.unref();
  }

  ref(): void {
    if (!this.forkProcess) return;
    this.forkProcess.ref();
    this.forkProcess.channel?.ref();
  }

  destroy(): Promise<void> {
    return new Promise<void>((resolve, reject) => {
      if (this.stateMachine.state === 'destroyed') {
        return resolve(undefined);
      }

      if (!this.forkProcess) {
        this.emitter.emit('task:destroyed');
        return resolve(undefined);
      }

      this.awaitingDestroy = true;
      const timeoutId = setTimeout(() => {
        clearTimeout(timeoutId);
        this.killFork();
        reject(new Error('Destroy operation timed out'))
      }, 5000);
  
      
      const onDestroy = () => {
        clearTimeout(timeoutId);
        this.off('task:destroyed', onDestroy);    
        resolve(undefined);
      };
      
      this.once('task:destroyed', onDestroy);
      
      this.forkProcess.send({
        command: 'task:destroy'
      });
    }).finally(() => {
      this.awaitingDestroy = false;
    });
  }

  // Correlated by an id echoed through the daemon (task:execute -> its
  // execution -> the forwarded event), so a scheduled fire in the daemon that
  // settles while this manual run is still in flight cannot resolve it.
  execute(): Promise<any> {
    return new Promise((resolve, reject) => {
      if (!this.forkProcess) {
        return reject(new Error('Cannot execute background task because it hasn\'t been started yet. Please initialize the task using the start() method before attempting to execute it.'));
      }

      const executionId = createID();

      // No timeout by default: wait for the task to actually finish or fail.
      // An optional `executeTimeout` (ms) opts into a guard against a daemon
      // that never reports back.
      let timeoutId: NodeJS.Timeout | undefined;
      if (typeof this.options?.executeTimeout === 'number') {
        timeoutId = setTimeout(() => {
          cleanupListeners();
          reject(new Error('Execution timeout exceeded'));
        }, this.options.executeTimeout);
      }

      const cleanupListeners = () => {
        if (timeoutId) clearTimeout(timeoutId);
        this.off('execution:finished', onFinished);
        this.off('execution:failed', onFail);
        this.off('task:failed', onTaskFailed);
      };

      const onFinished = (context: TaskContext) => {
        if (context.execution?.id !== executionId) return;
        cleanupListeners();
        resolve(context.execution?.result);
      };

      const onFail = (context: TaskContext) => {
        if (context.execution?.id !== executionId) return;
        cleanupListeners();
        reject(context.execution?.error || new Error('Execution failed without specific error'));
      };

      // A daemon exit can report at most one execution ID. Every other
      // pending call, including one still waiting to start, lost its daemon too.
      const onTaskFailed = (context: TaskContext) => {
        cleanupListeners();
        reject(context.error ?? new Error('Background task failed'));
      };

      this.on('execution:finished', onFinished);
      this.on('execution:failed', onFail);
      this.on('task:failed', onTaskFailed);

      this.forkProcess.send({
        command: 'task:execute',
        executionId
      });
    });
  }

  // Handles a coordinator:shouldRun request from the daemon: run the real
  // coordinator and reply. A coordinator error is reported back (via `error`) so
  // the daemon's runner fails closed and skips the run, mirroring the inline path.
  private async handleShouldRun(message: { key: string; ttlMs: number; reqId: string }): Promise<void> {
    let allowed = false;
    let error: string | undefined;
    try {
      allowed = this.runCoordinator ? await this.runCoordinator.shouldRun(message.key, message.ttlMs) : false;
    } catch (err: any) {
      /* v8 ignore next */
      error = err?.message ?? String(err);
    }
    /* v8 ignore next */
    this.forkProcess?.send({ type: 'coordinator:result', reqId: message.reqId, allowed, error });
  }

  private async handleComplete(key: string): Promise<void> {
    try {
      await this.runCoordinator?.onComplete?.(key);
    } catch (err: any) {
      this.logger.error('Run coordinator onComplete failed', err);
    }
  }

  on(event: TaskEvent, fun: (context: TaskContext) => Promise<void> | void): void {
    this.emitter.on(event, fun);
  }

  off(event: TaskEvent, fun: (context: TaskContext) => Promise<void> | void): void {
    this.emitter.off(event, fun);
  }

  once(event: TaskEvent, fun: (context: TaskContext) => Promise<void> | void): void {
    this.emitter.once(event, fun);
  }

  // The daemon runs with a no-op logger, so user-facing logging happens here in
  // the parent, driven by the events the daemon forwards. Mirrors the inline
  // task's logging policy.
  private logEvent(event: TaskEvent, context: TaskContext): void {
    switch(event){
      case 'execution:missed': {
        const handled = this.emitter.listenerCount('execution:missed') > 0;
        if(!this.suppressMissedWarning && !handled){
          this.logger.warn(`missed execution at ${context.date}! Possible blocking IO or high CPU user at the same process used by node-cron.`);
        }
        break;
      }
      case 'execution:overlap':
        if(this.options?.noOverlap){
          this.logger.warn('task still running, new execution blocked by overlap prevention!');
        }
        break;
      case 'execution:failed':
        if(context.execution?.error){
          this.logger.error(context.execution.error);
        }
        break;
    }
  }

  private createContext(executionDate: Date, execution?: Execution, reason?: SkipReason): TaskContext{
    const localTime = new LocalizedTime(executionDate, this.options?.timezone)
    const ctx: TaskContext = {
      date: localTime.toDate(),
      dateLocalIso: localTime.toISO(),
      triggeredAt: new Date(),
      task: this,
      execution: execution
    }

    if (reason) ctx.reason = reason;

    return ctx;
  }
}

/**
 * Strips options that cannot cross the process boundary (function-bearing
 * objects: a custom `logger` and the `runCoordinator`). The parent keeps the
 * original options; it does the logging itself and runs the coordinator on the
 * daemon's behalf over IPC.
 */
function serializableOptions(options?: TaskOptions): TaskOptions | undefined {
  if(!options) return options;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { logger: _logger, runCoordinator: _runCoordinator, ...rest } = options;
  return rest;
}

function deserializeError(str: string) {
  const data = JSON.parse(str);
  // Create the right kind of Error (TypeError, RangeError, etc.)
  const Err = globalThis[data.name] || Error;
  const err = new Err(data.message);
  // Some constructors (AggregateError, SuppressedError) do not take the
  // message as their first argument, so set it explicitly.
  if (typeof data.message === 'string') {
    err.message = data.message;
  }

  if (data.stack) {
    err.stack = data.stack;
  }

  Object.keys(data).forEach(key => {
    if (!['name','message','stack'].includes(key)) {
      err[key] = data[key];
    }
  });

  return err;
}

export default BackgroundScheduledTask;