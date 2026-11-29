// The examples' text: a scale cell's label from its `Intl` parts, a task's name and dates, and the
// formatters they keep. The package ships no text: every word the chart shows is the app's.
import type { GanttModel, GanttTask, ScaleCell } from "@fragiola/gantt-angular";
import type { Types } from "./data";

/** A scale cell's label: its `Intl` parts, joined. */
export const labelOf = (cell: ScaleCell): string =>
    cell.parts.map((part) => part.value).join("");

/** Whether a day cell is a Saturday or a Sunday (the axis is a wall clock written as UTC). */
export const isWeekend = (cell: ScaleCell): boolean =>
    cell.unit === "day" && [0, 6].includes(new Date(cell.start).getUTCDay());

/** A task's name (its data's). */
export const nameOf = (task: GanttTask<Types> | undefined): string =>
    task?.data?.name ?? task?.id ?? "";

const formats = new Map<string, Intl.DateTimeFormat>();

/** One formatter per locale and options, kept (a row formats its dates on every render). */
export function dateFormat(
    locale: string,
    options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
    const key = `${locale}|${JSON.stringify(options)}`;
    let format = formats.get(key);
    if (!format) {
        format = new Intl.DateTimeFormat(locale, {
            timeZone: "UTC",
            ...options,
        });
        formats.set(key, format);
    }
    return format;
}

/** A document day (`YYYY-MM-DD`) as "Dec 7". */
export function dayText(date: string | undefined, locale = "en-US"): string {
    if (!date) return "";
    return dateFormat(locale, { month: "short", day: "numeric" }).format(
        Date.parse(`${date.slice(0, 10)}T00:00:00Z`),
    );
}

/** The day before a document day: an inclusive end from an exclusive one. */
export function dayBefore(date: string): string {
    return new Date(Date.parse(`${date.slice(0, 10)}T00:00:00Z`) - 86_400_000)
        .toISOString()
        .slice(0, 10);
}

/** The day after a document day: an exclusive end from an inclusive one. */
export function dayAfter(date: string): string {
    return new Date(Date.parse(`${date.slice(0, 10)}T00:00:00Z`) + 86_400_000)
        .toISOString()
        .slice(0, 10);
}

/**
 * A task's dates as text: "Dec 1 – Dec 3" for a task (its last day, the end being exclusive),
 * "Dec 16" for a milestone, a summary's derived span.
 */
export function datesOf(
    model: GanttModel<Types, readonly never[]> | GanttModel<Types>,
    task: GanttTask<Types>,
    locale = "en-US",
): string {
    const m = model as GanttModel<Types>;
    if (task.type === "milestone") return dayText(task.start, locale);
    const span =
        task.type === "summary"
            ? m.get("task-span-by", { taskId: task.id })
            : undefined;
    const start = span ? new Date(span.start).toISOString() : task.start;
    const end = span ? new Date(span.end).toISOString() : task.end;
    if (!start || !end) return "";
    return `${dayText(start, locale)} – ${dayText(dayBefore(end), locale)}`;
}

/** A task's length in days, as text ("3 days"). */
export function durationOf(task: GanttTask<Types>): string {
    if (task.type !== "task" || !task.start || !task.end) return "";
    const days = Math.round(
        (Date.parse(`${task.end.slice(0, 10)}T00:00:00Z`) -
            Date.parse(`${task.start.slice(0, 10)}T00:00:00Z`)) /
            86_400_000,
    );
    return days === 1 ? "1 day" : `${days} days`;
}

/** A progress as text ("60%"). */
export const percent = (progress: number | undefined): string =>
    `${Math.round((progress ?? 0) * 100)}%`;

/** An axis value (the wall clock written as UTC) as a document day. */
const dayOf = (t: number): string => new Date(t).toISOString().slice(0, 10);

/**
 * A span's dates as text: "Dec 1 – Dec 3" (its last day: the end is exclusive), one date for a
 * point (a milestone).
 */
export function spanText(
    span: { readonly start: number; readonly end: number } | undefined,
    locale = "en-US",
): string {
    if (!span) return "";
    if (span.end <= span.start) return dayText(dayOf(span.start), locale);
    return `${dayText(dayOf(span.start), locale)} – ${dayText(dayOf(span.end - 86_400_000), locale)}`;
}

/** A span's length in whole days, as text ("3 days"; nothing for a point). */
export function spanDays(
    span: { readonly start: number; readonly end: number } | undefined,
): string {
    if (!span || span.end <= span.start) return "";
    const days = Math.round((span.end - span.start) / 86_400_000);
    return days === 1 ? "1 day" : `${days} days`;
}

/** A span's start as text ("Dec 1"). */
export const spanStart = (
    span: { readonly start: number } | undefined,
    locale = "en-US",
): string => (span ? dayText(dayOf(span.start), locale) : "");
