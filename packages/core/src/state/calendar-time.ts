// The time a model counts without `workingTime()`: the calendar's, every minute a working one.
import { MINUTE } from "../dates/plain-date";
import type { TimeOps } from "../features/define-feature";

export const CALENDAR: TimeOps = {
    startAt: (t) => t,
    moveEnd: (start, end, next) => next + end - start,
    duration: (start, end) => (end - start) / MINUTE,
    add: (t, minutes) => t + minutes * MINUTE,
    nonWorking: () => false,
};
