import { LocalizedTime, localTimeToTimestamp, readsBackTo } from './localized-time';
import { TimeMatcher } from './time-matcher';
import { matchesDayOfMonth, DayOfMonthField } from './day-of-month';
import { matchesDayOfWeek, DayOfWeekField } from './day-of-week';

// Upper bound on the calendar search before giving up. A century is far beyond
// any real recurrence (the calendar repeats within 28 years) and the loop is
// cheap, so reaching it means the expression can never match (e.g. `0 0 31 2 *`).
const MAX_DAYS = 366 * 100;

export class MatcherWalker {
  baseDate: Date;
  timeMatcher: TimeMatcher;
  timezone?: string;

  private readonly seconds: number[];
  private readonly minutes: number[];
  private readonly hours: number[];
  private readonly days: DayOfMonthField;
  private readonly months: number[];
  private readonly weekdays: DayOfWeekField;

  constructor(timeMatcher: TimeMatcher, baseDate: Date, timezone?: string) {
    this.baseDate = baseDate;
    this.timeMatcher = timeMatcher;
    this.timezone = timezone;

    const expressions = timeMatcher.expressions;
    this.seconds = sortedAsc(expressions[0]);
    this.minutes = sortedAsc(expressions[1]);
    this.hours = sortedAsc(expressions[2]);
    this.days = expressions[3];
    this.months = expressions[4];
    this.weekdays = expressions[5];
  }

  isMatching() {
    return this.timeMatcher.match(this.baseDate);
  }

  /**
   * Finds the next instant that satisfies the expression, strictly after the
   * base date.
   *
   * Instead of scanning time tick by tick, it infers candidates directly from
   * the cron fields: it walks the calendar day by day (a Y/M/D is the same
   * weekday in every timezone), and on each day that satisfies month and
   * day-of-month it tries the matching times in ascending order. Each candidate
   * must round-trip through the timezone to the same local date and time.
   */
  matchNext(): LocalizedTime {
    const months = this.months;
    const days = this.days;

    const baseMs = Math.floor(this.baseDate.getTime() / 1000) * 1000;
    const baseParts = new LocalizedTime(new Date(baseMs), this.timezone).getParts();

    let { year, month, day } = baseParts;

    for (let i = 0; i < MAX_DAYS; i++) {
      // Pre-check month, day-of-month and weekday before the (potentially
      // 86,400-wide) time-of-day scan. The weekday check mirrors match()
      // exactly, so it only skips days that would be rejected anyway, and it
      // avoids scanning every time on a day whose weekday can't match (e.g.
      // `* * * 15 * 1`, the 15th only when it is a Monday).
      if (months.includes(month) && matchesDayOfMonth(days, year, month, day) && this.matchesWeekday(year, month, day)) {
        // On the base day the result must be strictly after the base instant;
        // on later days any matching time of day qualifies.
        const lowerBound = i === 0 ? baseParts : null;
        const found = this.firstTimeOnDay(year, month, day, lowerBound, baseMs);
        if (found !== null) {
          return new LocalizedTime(new Date(found), this.timezone);
        }
      }

      ({ year, month, day } = nextDay(year, month, day));
    }

    throw new Error('Could not find next matching date within reasonable time range');
  }

  /**
   * Smallest matching (hour, minute, second) on the given calendar day that
   * materializes to a real instant strictly after the base. Returns the
   * timestamp, or null when no matching time of day qualifies (for example the
   * only matching wall-clock time falls in a DST spring-forward gap, or every
   * match on the base day is at or before the base instant).
   */
  private firstTimeOnDay(
    year: number,
    month: number,
    day: number,
    lowerBound: { hour: number; minute: number; second: number } | null,
    baseMs: number,
  ): number | null {
    const { seconds, minutes, hours } = this;

    for (const hour of hours) {
      // On the base day, whole earlier hours can be skipped cheaply.
      if (lowerBound && hour < lowerBound.hour) continue;
      for (const minute of minutes) {
        for (const second of seconds) {
          // Skip times of day at or before the base instant on the base day.
          if (lowerBound && !isLaterInDay(hour, minute, second, lowerBound)) continue;

          const candidate = { year, month, day, hour, minute, second, millisecond: 0 };
          const ts = localTimeToTimestamp(candidate, this.timezone);

          // A gap can shift this candidate onto a later scheduled time,
          // skipping a valid match in between. Require this exact wall clock.
          if (ts > baseMs && readsBackTo(ts, candidate, this.timezone)) {
            return ts;
          }
        }
      }
    }

    return null;
  }

  /**
   * Whether the calendar day matches the weekday field, including any
   * `<weekday>L` (last weekday) and `<weekday>#<nth>` (nth weekday) tokens. A
   * given Y/M/D has the same weekday in every timezone, so it is computed
   * arithmetically. `getUTCDay()` and the converted weekday field share the same
   * 0-6 (Sunday=0) space, so this matches what match() computes, making it a
   * safe pre-filter.
   */
  private matchesWeekday(year: number, month: number, day: number): boolean {
    const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    return matchesDayOfWeek(this.weekdays, year, month, day, weekday);
  }
}

function nextDay(year: number, month: number, day: number): { year: number; month: number; day: number } {
  const d = new Date(Date.UTC(year, month - 1, day + 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

function sortedAsc(values: number[]): number[] {
  return [...values].sort((a, b) => a - b);
}

// True when (hour, minute, second) is strictly later in the day than the bound.
function isLaterInDay(
  hour: number,
  minute: number,
  second: number,
  bound: { hour: number; minute: number; second: number },
): boolean {
  return hour * 3600 + minute * 60 + second > bound.hour * 3600 + bound.minute * 60 + bound.second;
}
