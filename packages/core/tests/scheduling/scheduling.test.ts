import { describe, expect, it } from "vitest";
import type { GanttLink, GanttTask } from "../../src/index";
import { createGanttModel } from "../../src/model/gantt-model";
import { scheduleWork, scheduling } from "../../src/scheduling/index";
import { dayOf, doc, link, random, task } from "../fixture";

const dates = (
    model: { get(key: "task-by", p: { id: string }): GanttTask | undefined },
    id: string,
) => {
    const t = model.get("task-by", { id });
    return [t?.start, t?.end];
};

describe("scheduling() (D19)", () => {
    it("schedules each link type, with a positive and a negative lag", () => {
        const cases: [GanttLink["type"], number, string[]][] = [
            ["finish-to-start", 0, [dayOf(5), dayOf(7)]],
            ["finish-to-start", 1440, [dayOf(6), dayOf(8)]],
            ["finish-to-start", -1440, [dayOf(4), dayOf(6)]],
            ["start-to-start", 2880, [dayOf(2), dayOf(4)]],
            ["finish-to-finish", 0, [dayOf(3), dayOf(5)]],
            ["start-to-finish", 4320, [dayOf(1), dayOf(3)]],
        ];
        for (const [type, lag, expected] of cases) {
            const model = createGanttModel(
                doc(
                    [
                        task("a", dayOf(0), dayOf(5)),
                        task("b", dayOf(-10), dayOf(-8)),
                    ],
                    [link("l", "a", "b", type, { lag })],
                ),
                { features: [scheduling()] },
            );
            model.run("project.schedule", {});
            expect(dates(model, "b"), `${type} ${lag}`).toEqual(expected);
        }
    });

    it("pushes successors after a move, in the same step: one command, one event (E47, E49)", () => {
        const model = createGanttModel(
            doc(
                [
                    task("a", dayOf(0), dayOf(2)),
                    task("b", dayOf(2), dayOf(4)),
                    task("c", dayOf(4), dayOf(5)),
                    task("x", dayOf(0), dayOf(1)),
                ],
                [link("ab", "a", "b"), link("bc", "b", "c")],
            ),
            { features: [scheduling()] },
        );
        const events: unknown[] = [];
        model.subscribe((event) => events.push(event.after.tasks[2]?.start));
        model.run("task.move", { taskId: "a", delta: { days: 3 } });
        expect(dates(model, "b")).toEqual([dayOf(5), dayOf(7)]);
        expect(dates(model, "c")).toEqual([dayOf(7), dayOf(8)]);
        expect(events).toEqual([dayOf(7)]);
        // push only: moving a back leaves the successors where they are
        model.run("task.move", { taskId: "a", delta: { days: -3 } });
        expect(dates(model, "b")).toEqual([dayOf(5), dayOf(7)]);
        // an unlinked task's edit visits only itself (E48)
        scheduleWork.visits = 0;
        model.run("task.move", { taskId: "x", delta: { days: 1 } });
        expect(scheduleWork.visits).toBe(1);
    });

    it("pulls successors back to their earliest in strict mode, and never moves a manual task", () => {
        const model = createGanttModel(
            doc(
                [
                    task("a", dayOf(0), dayOf(2)),
                    task("b", dayOf(6), dayOf(8)),
                    task("c", dayOf(9), dayOf(10), { manual: true }),
                ],
                [link("ab", "a", "b"), link("bc", "b", "c")],
            ),
            {
                features: [
                    scheduling({ mode: "strict", scheduleOnLoad: true }),
                ],
            },
        );
        expect(dates(model, "b")).toEqual([dayOf(2), dayOf(4)]);
        expect(dates(model, "c")).toEqual([dayOf(9), dayOf(10)]);
        model.run("task.move", { taskId: "a", delta: { days: 10 } });
        expect(dates(model, "b")).toEqual([dayOf(12), dayOf(14)]);
        expect(dates(model, "c")).toEqual([dayOf(9), dayOf(10)]);
    });

    it("reschedules when a link is added or its lag set or cleared (E45)", () => {
        const model = createGanttModel(
            doc([task("a", dayOf(0), dayOf(3)), task("b", dayOf(0), dayOf(1))]),
            {
                features: [scheduling()],
            },
        );
        model.run("link.add", {
            link: {
                id: "ab",
                fromTaskId: "a",
                toTaskId: "b",
                type: "finish-to-start",
            },
        });
        expect(dates(model, "b")).toEqual([dayOf(3), dayOf(4)]);
        model.run("link.update", { linkId: "ab", fields: { lag: 2880 } });
        expect(dates(model, "b")).toEqual([dayOf(5), dayOf(6)]);
        expect(model.get("link-by", { id: "ab" })?.lag).toBe(2880);
        model.run("link.update", { linkId: "ab", fields: { lag: null } });
        expect(model.get("link-by", { id: "ab" })).not.toHaveProperty("lag");
    });

    it("equals a full pass after random moves on random DAGs (a property test)", () => {
        for (let seed = 1; seed <= 200; seed++) {
            const next = random(seed);
            const tasks = Array.from({ length: 15 }, (_, i) => {
                const s = Math.floor(next() * 30);
                return task(
                    `t${i}`,
                    dayOf(s),
                    dayOf(s + 1 + Math.floor(next() * 4)),
                );
            });
            const links: GanttLink[] = [];
            const types: GanttLink["type"][] = [
                "finish-to-start",
                "start-to-start",
                "finish-to-finish",
                "start-to-finish",
            ];
            for (let i = 0; i < 20; i++) {
                const a = Math.floor(next() * 14);
                const b = a + 1 + Math.floor(next() * (14 - a));
                const type = types[Math.floor(next() * 4)] as GanttLink["type"];
                if (
                    !links.some(
                        (l) =>
                            l.fromTaskId === `t${a}` &&
                            l.toTaskId === `t${b}` &&
                            l.type === type,
                    )
                ) {
                    links.push(
                        link(`l${i}`, `t${a}`, `t${b}`, type, {
                            lag: Math.floor(next() * 5 - 2) * 1440,
                        }),
                    );
                }
            }
            for (const mode of ["push", "strict"] as const) {
                const model = createGanttModel(doc(tasks, links), {
                    features: [scheduling({ mode, scheduleOnLoad: true })],
                });
                for (let step = 0; step < 5; step++) {
                    model.run("task.move", {
                        taskId: `t${Math.floor(next() * 15)}`,
                        delta: { days: Math.floor(next() * 20) - 10 },
                    });
                }
                const incremental = model.get("gantt-json");
                model.run("project.schedule", {});
                expect(model.get("gantt-json"), `seed ${seed} ${mode}`).toEqual(
                    incremental,
                );
            }
        }
    });

    it("schedules a 10k-task chain linearly, and an incremental pass visits the successor closure only (E44)", () => {
        const tasks = Array.from({ length: 10_000 }, (_, i) =>
            task(`t${i}`, dayOf(0), dayOf(1)),
        );
        const links = Array.from({ length: 9_999 }, (_, i) =>
            link(`l${i}`, `t${i}`, `t${i + 1}`),
        );
        scheduleWork.visits = 0;
        const model = createGanttModel(doc(tasks, links), {
            features: [scheduling({ scheduleOnLoad: true })],
        });
        expect(scheduleWork.visits).toBe(10_000);
        expect(dates(model, "t9999")).toEqual([dayOf(9999), dayOf(10_000)]);
        scheduleWork.visits = 0;
        model.run("task.move", { taskId: "t9990", delta: { days: 1 } });
        expect(scheduleWork.visits).toBe(10);
    });

    it("refuses a lag without the feature but loads it with the feature", () => {
        const json = doc(
            [task("a", dayOf(0), dayOf(1)), task("b", dayOf(1), dayOf(2))],
            [link("ab", "a", "b", "finish-to-start", { lag: 60 })],
        );
        expect(() => createGanttModel(json)).toThrow("requires scheduling()");
        expect(
            createGanttModel(json, { features: [scheduling()] }).get(
                "gantt-json",
            ),
        ).toEqual(json);
    });
});
