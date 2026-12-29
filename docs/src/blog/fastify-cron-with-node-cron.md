---
title: "Cron jobs in Fastify: a node-cron alternative to @fastify/schedule"
date: 2026-12-28
author: Lucas Merencia
description: "@node-cron/fastify is the official node-cron plugin for Fastify, an alternative to @fastify/schedule: declare cron jobs at registration and get distributed scheduling, background tasks in a forked process, lifecycle events and execution caps."
sidebar: false
head:
  - - meta
    - name: keywords
      content: "fastify cron, fastify scheduler, @fastify/schedule alternative, fastify scheduled tasks, fastify cron plugin, fastify distributed cron, node-cron fastify"
  - - meta
    - property: "og:type"
      content: article
  - - meta
    - property: "og:title"
      content: "Cron jobs in Fastify: a node-cron alternative to @fastify/schedule"
  - - meta
    - property: "og:description"
      content: "A familiar register + fastify.scheduler setup, with cron jobs declared at registration, distributed scheduling, background tasks and events."
---

# Cron jobs in Fastify: a node-cron alternative to `@fastify/schedule`

Fastify's ecosystem option for scheduling is [`@fastify/schedule`](https://github.com/fastify/fastify-schedule), which puts a [`toad-scheduler`](https://github.com/kibertoad/toad-scheduler) instance on your app. You build `Job` objects around `Task` objects, either on an interval (`{ minutes: 5 }`) or from a cron expression with an optional timezone, and that covers the basics. What it does not give you out of the box: running a job **once across a fleet**, **background tasks** in a separate process, per-execution **events**, or execution caps.

[`@node-cron/fastify`](/fastify) is the **official** node-cron plugin for Fastify. It keeps the parts that feel familiar, a `register` call and a `fastify.scheduler` decorator, but is backed by node-cron, so a job is a cron expression plus a function and the whole node-cron feature set comes with it.

## The same shape you already know

```ts
import Fastify from 'fastify';
import { fastifyNodeCron } from '@node-cron/fastify';

const app = Fastify();

await app.register(fastifyNodeCron, {
  tasks: [
    { cron: '0 3 * * *', name: 'nightly-backup', run: () => runBackup() },
  ],
});
```

Jobs declared in `tasks` start when Fastify is ready and are destroyed on close. (`@fastify/schedule` also stops its jobs on close, but it has no `tasks` option, and a job starts as soon as you add it.) You can also schedule imperatively from a route through the decorator:

```ts
app.post('/reports/enable', async () => {
  app.scheduler.schedule('*/5 * * * *', () => sendReport(), { name: 'report' });
  return { scheduled: true };
});
```

## What you gain

**A cron expression is the whole job definition.** `'0 3 * * *'` for 3 AM daily, `'*/20 * * * * *'` for every 20 seconds. No `Task` and `Job` objects to wire together.

**Run once across a fleet.** Mark a job `distributed: true`, give it a `name`, and pass a coordinator. With a shared one such as [`@node-cron/redis-coordinator`](https://www.npmjs.com/package/@node-cron/redis-coordinator), each scheduled time runs on one instance, and another can take the next one if a node goes down.

```ts
import { RedisLockCoordinator } from '@node-cron/redis-coordinator';

await app.register(fastifyNodeCron, {
  runCoordinator: new RedisLockCoordinator(redis),
  tasks: [{ cron: '0 3 * * *', name: 'nightly-backup', distributed: true, run: () => runBackup() }],
});
```

**Background tasks.** Point `run` at the absolute path of a file that exports `task`, and the job runs in a forked child process, so heavy work never blocks Fastify's event loop.

**Events and control.** `schedule()` returns a node-cron `ScheduledTask`:

```ts
const task = app.scheduler.schedule('* * * * *', () => work(), { name: 'work' });
task.on('execution:failed', (ctx) => app.log.error(ctx.execution?.error));
task.getNextRun();
```

Plus per-task IANA timezones (`timezone`), overlap control (`noOverlap`), and execution caps (`maxExecutions`).

## Migrating from `@fastify/schedule`

You swap the registered plugin and keep the `app.scheduler` name, but the object behind it is different: instead of adding a `toad-scheduler` `Job`, you call `schedule()` with a cron expression and a function.

```ts
// Before
import { fastifySchedule } from '@fastify/schedule';
import { AsyncTask, SimpleIntervalJob } from 'toad-scheduler';

await app.register(fastifySchedule);
const task = new AsyncTask('poll', () => pollForData());
app.scheduler.addSimpleIntervalJob(new SimpleIntervalJob({ minutes: 5 }, task));
```

```ts
// After
import { fastifyNodeCron } from '@node-cron/fastify';

await app.register(fastifyNodeCron);
app.scheduler.schedule('*/5 * * * *', () => pollForData(), { name: 'poll', noOverlap: true });
```

An interval of `{ minutes: 5 }` becomes `'*/5 * * * *'`; for sub-minute work use the 6-field form with seconds. Two differences to keep in mind: a cron expression fires on the clock (`:00`, `:05`, `:10`) rather than counting from when the job was added, and `SimpleIntervalJob` prevents overlapping runs by default, which in node-cron is `noOverlap: true`.

## When to switch

If your scheduling needs are a couple of intervals or cron jobs on one instance, `@fastify/schedule` is perfectly fine. Reach for `@node-cron/fastify` when you run across replicas, need to isolate heavy work, or want to observe executions. Switching means changing the registration and rewriting each job as a `schedule()` call or a `tasks` entry.

- Guide: [`@node-cron/fastify`](/fastify)
- Running across replicas? [Distributed Coordination](/distributed-coordination)
