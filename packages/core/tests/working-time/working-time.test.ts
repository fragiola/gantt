import { describe, expect, it } from "vitest";
import { DAY, HOUR } from "../../src/dates/plain-date";
import { createGanttModel } from "../../src/model/gantt-model";
import { scheduling } from "../../src/scheduling/index";
import { workingTime, workingTimeOps } from "../../src/working-time/index";
import { doc, link, task } from "../fixture";

const at = (y: number, m: number, d: number, h = 0) => Date.UTC(y, m - 1, d, h);
// 2026-12-04 is a Friday, 2026-12-07 a Monday
const WEEK = { weekdays: [1, 2, 3, 4, 5] };
const HOURS = {
    weekdays: [1, 2, 3, 4, 5],
    hours: [
        { from: "09:00", to: "12:00" },
        { from: "13:00", to: "18:00" },
    ],
};

describe("working time (D18)", () => {
    it("counts working minutes, skipping weekends and exceptions", () => {
        const ops = workingTimeOps({
            ...WEEK,
            exceptions: [{ date: "2026-12-08", working: false }],
        });
        expect(ops.duration(at(2026, 12, 4), at(2026, 12, 9))).toBe(2 * 1440);
        expect(ops.duration(at(2026, 12, 5), at(2026, 12, 7))).toBe(0);
        expect(ops.nonWorking(at(2026, 12, 5), at(2026, 12, 6))).toBe(true);
        expect(ops.startAt(at(2026, 12, 5, 10))).toBe(at(2026, 12, 7));
        expect(ops.add(at(2026, 12, 4), 2 * 1440)).toBe(at(2026, 12, 8));
        expect(ops.add(at(2026, 12, 9), -1440)).toBe(at(2026, 12, 7));
        const hours = workingTimeOps(HOURS);
        expect(hours.duration(at(2026, 12, 7), at(2026, 12, 8))).toBe(8 * 60);
        expect(hours.startAt(at(2026, 12, 7, 12) + 0.5 * HOUR)).toBe(
            at(2026, 12, 7, 13),
        );
        // an end lands at the close of a working day, not at the next opening
        expect(hours.add(at(2026, 12, 7, 9), 8 * 60)).toBe(at(2026, 12, 7, 18));
        expect(hours.add(at(2026, 12, 4, 17), 2 * 60)).toBe(
            at(2026, 12, 7, 10),
        );
        // a wide cache keeps the values it had
        const a = hours.duration(at(2026, 12, 7), at(2026, 12, 11));
        hours.duration(at(2020, 1, 1), at(2030, 1, 1));
        expect(hours.duration(at(2026, 12, 7), at(2026, 12, 11))).toBe(a);
    });

    it("keeps a task's working duration when it moves across a weekend or a holiday", () => {
        const model = createGanttModel(
            doc([task("a", "2026-12-02", "2026-12-04")], [], {
                workingTime: {
                    ...WEEK,
                    exceptions: [{ date: "2026-12-07", working: false }],
                },
            }),
            { features: [workingTime()] },
        );
        expect(model.get("task-duration-by", { taskId: "a" })).toBe(2 * 1440);
        model.run("task.move", { taskId: "a", delta: { days: 2 } });
        // Friday 4th, then the weekend and the holiday on Monday 7th: Tuesday 8th ends it
        expect(model.get("task-by", { id: "a" })).toMatchObject({
            start: "2026-12-04",
            end: "2026-12-09",
        });
        expect(model.get("task-duration-by", { taskId: "a" })).toBe(2 * 1440);
        // a start on a weekend lands on the next working day
        model.run("task.move", { taskId: "a", start: "2026-12-12" });
        expect(model.get("task-by", { id: "a" })).toMatchObject({
            start: "2026-12-14",
            end: "2026-12-16",
        });
    });

    it("marks non-working scale cells, and answers time-working", () => {
        const model = createGanttModel(doc([], [], { workingTime: WEEK }), {
            features: [workingTime()],
        });
        const saturday = at(2026, 12, 5);
        expect(
            model.get("cell-attributes-by", {
                start: saturday,
                end: saturday + DAY,
                unit: "day",
            }),
        ).toMatchObject({
            "data-non-working": "",
        });
        expect(
            model.get("cell-attributes-by", {
                start: saturday - DAY,
                end: saturday,
                unit: "day",
            }),
        ).not.toHaveProperty("data-non-working");
        // a week holds working days: it is working (E42)
        expect(
            model.get("cell-attributes-by", {
                start: at(2026, 11, 30),
                end: at(2026, 12, 7),
                unit: "week",
            }),
        ).not.toHaveProperty("data-non-working");
        expect(model.is("time-working", { at: "2026-12-05T10:00:00Z" })).toBe(
            false,
        );
        expect(model.is("time-working", { at: "2026-12-04T10:00:00Z" })).toBe(
            true,
        );
    });

    it("counts a lag in working time, never mixing units (E46)", () => {
        const model = createGanttModel(
            doc(
                [
                    task("a", "2026-12-02", "2026-12-04"),
                    task("b", "2026-12-14", "2026-12-15"),
                ],
                [link("ab", "a", "b", "finish-to-start", { lag: 1440 })],
                {
                    workingTime: WEEK,
                },
            ),
            { features: [workingTime(), scheduling({ mode: "strict" })] },
        );
        model.run("project.schedule", {});
        // a ends Thursday 3rd (exclusive 4th); a one working-day lag: b starts Monday 7th
        expect(model.get("task-by", { id: "b" })).toMatchObject({
            start: "2026-12-07",
            end: "2026-12-08",
        });
    });
});
