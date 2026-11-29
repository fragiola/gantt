// @vitest-environment jsdom
// Regressions found in review: each one a rule of AGENTS.md that a path had missed.
import { afterEach, describe, expect, it } from "vitest";
import { drag } from "../src/drag/index";
import { createGanttModel } from "../src/model/gantt-model";
import { scheduling } from "../src/scheduling/index";
import { workingTime } from "../src/working-time/index";
import { mount, unmountAll } from "./engine/harness";
import { dayOf, doc, link, summary, task } from "./fixture";

afterEach(unmountAll);

describe("review regressions", () => {
    it("delivers every commit to every listener in order, a listener's command queued after", () => {
        const model = createGanttModel(doc([task("a", dayOf(0), dayOf(1))]));
        const heard: string[][] = [[], []];
        model.subscribe((event) => {
            heard[0]?.push(event.command);
            if (event.command === "task.set-progress")
                model.run("task.set-data", { taskId: "a", data: 1 });
        });
        model.subscribe((event) => heard[1]?.push(event.command));
        model.run("task.set-progress", { taskId: "a", progress: 1 });
        expect(heard).toEqual([
            ["task.set-progress", "task.set-data"],
            ["task.set-progress", "task.set-data"],
        ]);
    });

    it("places a timed bar again after a time zone change, and labels cells in a new locale", () => {
        const json = doc(
            [task("a", "2026-12-01T10:00:00Z", "2026-12-01T20:00:00Z")],
            [],
            {
                range: { start: "2026-11-01", end: "2027-01-01" },
                scales: [{ unit: "day", step: 1 }],
            },
        );
        const model = createGanttModel(json);
        model.get("bar-by", { taskId: "a" });
        model.run("settings.set", {
            settings: { timeZone: "America/New_York" },
        });
        const fresh = createGanttModel({
            ...json,
            settings: { ...json.settings, timeZone: "America/New_York" },
        });
        expect(model.get("bar-by", { taskId: "a" })).toEqual(
            fresh.get("bar-by", { taskId: "a" }),
        );
        const axis = model.get("axis");
        const before = model.get("scale-cells", {
            from: axis.start,
            to: axis.start + 864e5,
        })[0]?.[0];
        model.run("settings.set", {
            settings: { locale: "pt-BR", timeZone: null },
        });
        const after = model.get("scale-cells", {
            from: axis.start,
            to: axis.start + 864e5,
        })[0]?.[0];
        expect(after).not.toBe(before);
    });

    it("asks every task's own flag: a summary's move, an update's dates, a branch's removal", () => {
        const model = createGanttModel(
            doc([
                summary("s"),
                task("a", dayOf(0), dayOf(1), {
                    parentId: "s",
                    movable: false,
                    deletable: false,
                }),
            ]),
        );
        expect(
            model.run("task.move", { taskId: "s", delta: { days: 1 } }),
        ).toMatchObject({ ok: false, error: { reason: "movable" } });
        expect(
            model.run("task.update", {
                taskId: "a",
                fields: { start: dayOf(-1) },
            }),
        ).toMatchObject({ ok: false, error: { reason: "movable" } });
        expect(model.run("task.remove", { taskId: "s" })).toMatchObject({
            ok: false,
            error: { reason: "deletable" },
        });
    });

    it("pulls a successor back when its link is removed, in strict mode", () => {
        const model = createGanttModel(
            doc(
                [task("a", dayOf(0), dayOf(5)), task("b", dayOf(0), dayOf(1))],
                [link("ab", "a", "b")],
            ),
            {
                features: [
                    scheduling({ mode: "strict", scheduleOnLoad: true }),
                ],
            },
        );
        model.run("link.add", {
            link: {
                id: "x",
                fromTaskId: "a",
                toTaskId: "b",
                type: "start-to-start",
                lag: 0,
            },
        });
        expect(model.get("task-by", { id: "b" })?.start).toBe(dayOf(5));
        model.run("link.remove", { linkId: "ab" });
        expect(model.get("task-by", { id: "b" })?.start).toBe(dayOf(0));
    });

    it("counts empty working hours as calendar time instead of hanging", () => {
        const model = createGanttModel(
            doc([task("a", dayOf(0), dayOf(2))], [], {
                workingTime: { weekdays: [1, 2, 3, 4, 5], hours: [] },
            }),
            {
                features: [workingTime()],
            },
        );
        expect(model.get("task-duration-by", { taskId: "a" })).toBe(2 * 1440);
    });

    it("cancels a gesture on detach, and keeps the next click after a release with none", () => {
        const m = mount(doc([task("a", "2026-12-01", "2026-12-03")]), {
            features: [drag()],
        });
        m.scroll(1100);
        const [x, y] = m.at("2026-12-01", 0);
        m.pointer("pointerdown", m.part("a", "bar"), x, y);
        m.pointer("pointermove", m.root, x + 80, y);
        m.flush();
        m.pointer("pointerup", m.root, x + 80, y);
        // no click followed that release: the next press and click are the user's
        const clicks: string[] = [];
        m.engine.subscribe(
            (event) => event.type === "task-click" && clicks.push(event.taskId),
        );
        m.pointer("pointerdown", m.part("a", "bar"), x, y);
        m.part("a", "bar").click();
        expect(clicks).toEqual(["a"]);
        m.pointer("pointerdown", m.part("a", "bar"), x, y);
        m.pointer("pointermove", m.root, x + 80, y);
        m.flush();
        m.engine.adapter.detach();
        expect(m.engine.get("drag-preview")).toBeUndefined();
    });
});
