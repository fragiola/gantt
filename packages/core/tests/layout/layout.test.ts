import { describe, expect, it } from "vitest";
import { routeOf } from "../../src/layout/link-path";
import { work } from "../../src/state/derived";
import { link, milestone, modelOf, project, summary, task } from "../fixture";

describe("rows (D10)", () => {
    it("flattens the visible tasks with their level, path, position and set size", () => {
        const model = project();
        expect(model.get("rows")).toEqual([
            {
                taskId: "p",
                level: 1,
                path: "/0",
                posinset: 1,
                setsize: 2,
                expandable: true,
            },
            {
                taskId: "a",
                level: 2,
                path: "/0/0",
                posinset: 1,
                setsize: 2,
                expandable: false,
            },
            {
                taskId: "b",
                level: 2,
                path: "/0/1",
                posinset: 2,
                setsize: 2,
                expandable: false,
            },
            {
                taskId: "m",
                level: 1,
                path: "/1",
                posinset: 2,
                setsize: 2,
                expandable: false,
            },
        ]);
        expect(model.get("row-index-by", { taskId: "m" })).toBe(3);
        model.run("task.set-expanded", { taskId: "p", expanded: false });
        expect(model.get("rows").map((row) => row.taskId)).toEqual(["p", "m"]);
        expect(model.get("row-index-by", { taskId: "a" })).toBe(-1);
    });

    it("keeps the rows (and each row) the same objects until the structure or an expand changes", () => {
        const model = project();
        const rows = model.get("rows");
        model.run("task.move", { taskId: "a", delta: { days: 1 } });
        expect(model.get("rows")).toBe(rows);
        model.run("task.set-expanded", { taskId: "p", expanded: false });
        const collapsed = model.get("rows");
        expect(collapsed).not.toBe(rows);
        expect(collapsed[0]).toBe(rows[0]);
        // a row holds no index: the same fields, the same object
        expect(collapsed[1]).toBe(rows[3]);
    });

    it("keeps array order for numeric-looking ids (E2)", () => {
        const model = modelOf([
            task("10", "2026-12-01", "2026-12-02"),
            task("2", "2026-12-01", "2026-12-02"),
            task("1", "2026-12-01", "2026-12-02"),
        ]);
        expect(model.get("rows").map((row) => row.taskId)).toEqual([
            "10",
            "2",
            "1",
        ]);
    });
});

describe("range, axis and bars", () => {
    it("derives the range from the tasks with one top-scale unit on each side, counting a last milestone (E19)", () => {
        const model = modelOf([
            task("a", "2026-12-01", "2026-12-03"),
            milestone("m", "2027-01-31"),
        ]);
        expect(model.get("range")).toEqual({
            start: "2026-11-01",
            end: "2027-03-01",
        });
        const exact = modelOf([milestone("m", "2027-02-01")]);
        expect(exact.get("range")).toEqual({
            start: "2027-01-01",
            end: "2027-03-01",
        });
        const weekly = modelOf([task("a", "2026-12-02", "2026-12-03")], [], {
            scales: [
                { unit: "week", step: 1 },
                { unit: "day", step: 1 },
            ],
        });
        expect(weekly.get("range")).toEqual({
            start: "2026-11-23",
            end: "2026-12-14",
        });
    });

    it("uses settings.range when given, and grows a derived range with the tasks (E20, E30)", () => {
        const fixed = project({
            range: { start: "2026-11-15", end: "2027-01-15" },
        });
        expect(fixed.get("range")).toEqual({
            start: "2026-11-15",
            end: "2027-01-15",
        });
        const model = project();
        model.run("task.move", { taskId: "m", start: "2027-04-10" });
        expect(model.get("range")).toEqual({
            start: "2026-11-01",
            end: "2027-06-01",
        });
    });

    it("places bars by pure arithmetic: integer pixels, a milestone as a point", () => {
        const model = project({ cellWidth: 30 });
        expect(model.get("bar-by", { taskId: "a" })).toEqual({
            taskId: "a",
            inlineStart: 30 * 30,
            width: 60,
            row: 1,
            kind: "task",
        });
        expect(model.get("bar-by", { taskId: "p" })).toMatchObject({
            inlineStart: 900,
            width: 120,
            kind: "summary",
        });
        expect(model.get("bar-by", { taskId: "m" })).toMatchObject({
            width: 0,
            kind: "milestone",
            row: 3,
        });
    });

    it("keeps an unchanged task's bar and link path the same object after an unrelated command", () => {
        const model = modelOf(
            [
                task("a", "2026-12-01", "2026-12-03"),
                task("b", "2026-12-03", "2026-12-05"),
                task("c", "2026-12-08", "2026-12-09"),
                task("d", "2026-12-08", "2026-12-09"),
            ],
            [link("ab", "a", "b"), link("cd", "c", "d")],
        );
        const a = model.get("bar-by", { taskId: "a" });
        const ab = model.get("link-path-by", { linkId: "ab" });
        const cd = model.get("link-path-by", { linkId: "cd" });
        model.run("task.move", { taskId: "c", delta: { days: 1 } });
        expect(model.get("bar-by", { taskId: "a" })).toBe(a);
        expect(model.get("link-path-by", { linkId: "ab" })).toBe(ab);
        expect(model.get("link-path-by", { linkId: "cd" })).not.toBe(cd);
        // a new task then its update: a new bar for it, the same for the others (E9)
        model.run("task.add", {
            task: {
                id: "e",
                type: "task",
                start: "2026-12-02",
                end: "2026-12-04",
            },
        });
        const e = model.get("bar-by", { taskId: "e" });
        model.run("task.update", {
            taskId: "e",
            fields: { end: "2026-12-05" },
        });
        expect(model.get("bar-by", { taskId: "e" })).not.toBe(e);
        expect(model.get("bar-by", { taskId: "a" })).toBe(a);
    });
});

describe("link paths (D10, D13)", () => {
    const bar = (inlineStart: number, width: number, row: number) => ({
        inlineStart,
        width,
        row,
    });

    it("routes finish-to-start forward, with a turn on the row boundary when it does not fit", () => {
        expect(
            routeOf("finish-to-start", bar(0, 40, 0), bar(80, 40, 2), 30),
        ).toEqual([
            { inline: 40, block: 15 },
            { inline: 52, block: 15 },
            { inline: 52, block: 75 },
            { inline: 80, block: 75 },
        ]);
        expect(
            routeOf("finish-to-start", bar(0, 40, 0), bar(80, 40, 0), 30),
        ).toEqual([
            { inline: 40, block: 15 },
            { inline: 80, block: 15 },
        ]);
        expect(
            routeOf("finish-to-start", bar(0, 40, 1), bar(30, 40, 3), 30),
        ).toEqual([
            { inline: 40, block: 45 },
            { inline: 52, block: 45 },
            { inline: 52, block: 60 },
            { inline: 18, block: 60 },
            { inline: 18, block: 105 },
            { inline: 30, block: 105 },
        ]);
    });

    it("routes the other three types from and to the right ends", () => {
        expect(
            routeOf("start-to-start", bar(50, 40, 0), bar(80, 40, 1), 30),
        ).toEqual([
            { inline: 50, block: 15 },
            { inline: 38, block: 15 },
            { inline: 38, block: 45 },
            { inline: 80, block: 45 },
        ]);
        expect(
            routeOf("finish-to-finish", bar(0, 40, 0), bar(80, 40, 1), 30).at(
                -1,
            ),
        ).toEqual({ inline: 120, block: 45 });
        expect(
            routeOf("finish-to-finish", bar(0, 40, 0), bar(80, 40, 1), 30)[1],
        ).toEqual({ inline: 132, block: 15 });
        const sf = routeOf(
            "start-to-finish",
            bar(100, 40, 0),
            bar(0, 40, 1),
            30,
        );
        expect(sf).toEqual([
            { inline: 100, block: 15 },
            { inline: 88, block: 15 },
            { inline: 88, block: 45 },
            { inline: 40, block: 45 },
        ]);
    });

    it("gives logical points only: the same path in an RTL page (the adapter mirrors the SVG)", () => {
        const model = project();
        const path = model.get("link-path-by", { linkId: "l1" });
        expect(path?.points.every((p) => "inline" in p && "block" in p)).toBe(
            true,
        );
        expect(model.get("link-path-by", { linkId: "nope" })).toBeUndefined();
        model.run("task.set-expanded", { taskId: "p", expanded: false });
        expect(model.get("link-path-by", { linkId: "l1" })).toBeUndefined();
    });
});

describe("the links' row index (D11)", () => {
    it("gives the links meeting a row window, visiting only candidates", () => {
        const tasks = Array.from({ length: 400 }, (_, i) =>
            task(`t${i}`, "2026-12-01", "2026-12-02"),
        );
        const links = Array.from({ length: 399 }, (_, i) =>
            link(`l${i}`, `t${i}`, `t${i + 1}`),
        );
        links.push(link("long", "t0", "t399", "start-to-start"));
        const model = modelOf(tasks, links);
        model.get("links-in-rows", { from: 0, to: 1 });
        work.links = 0;
        const ids = model.get("links-in-rows", { from: 200, to: 220 });
        expect([...ids].sort()).toEqual(
            [
                "long",
                ...Array.from({ length: 22 }, (_, i) => `l${199 + i}`),
            ].sort(),
        );
        expect(work.links).toBeLessThanOrEqual(3 * 32 + 1);
        // a collapse rebuilds it: hidden ends are not candidates
        const tree = modelOf(
            [
                summary("s"),
                task("a", "2026-12-01", "2026-12-02", { parentId: "s" }),
                task("b", "2026-12-01", "2026-12-02"),
            ],
            [link("ab", "a", "b")],
        );
        expect(tree.get("links-in-rows", { from: 0, to: 5 })).toEqual(["ab"]);
        tree.run("task.set-expanded", { taskId: "s", expanded: false });
        expect(tree.get("links-in-rows", { from: 0, to: 5 })).toEqual([]);
    });
});

describe("scale cells through the model", () => {
    it("gives the cells of the settings' scales inside a window of the axis", () => {
        const model = project();
        const axis = model.get("axis");
        const [months, days] = model.get("scale-cells", {
            from: axis.start,
            to: axis.start + 3 * 864e5,
        });
        expect(months?.length).toBe(1);
        expect(days?.map((cell) => cell.width)).toEqual([40, 40, 40]);
        expect(model.get("scales")).toEqual([
            { unit: "month", step: 1 },
            { unit: "day", step: 1 },
        ]);
        expect(model.get("row-height")).toBe(36);
    });
});
