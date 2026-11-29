import { describe, expect, it } from "vitest";
import { modelOf, NOW, project, task } from "../fixture";

describe("part attribute records (D24)", () => {
    it("gives a row its part, path, id and treegrid ARIA", () => {
        const model = project();
        expect(model.get("row-attributes-by", { taskId: "p" })).toEqual({
            "data-gantt-part": "row",
            "data-task-id": "p",
            "data-gantt-path": "/0",
            role: "row",
            "aria-rowindex": "3",
            "aria-level": "1",
            "aria-posinset": "1",
            "aria-setsize": "2",
            "aria-expanded": "true",
            "data-expanded": "",
            "data-summary": "",
        });
        expect(model.get("row-attributes-by", { taskId: "m" })).toMatchObject({
            "data-milestone": "",
        });
        model.run("task.set-expanded", { taskId: "p", expanded: false });
        expect(model.get("row-attributes-by", { taskId: "p" })).toMatchObject({
            "aria-expanded": "false",
        });
        expect(
            model.get("row-attributes-by", { taskId: "p" }),
        ).not.toHaveProperty("data-expanded");
        expect(model.get("row-attributes-by", { taskId: "a" })).toBeUndefined();
    });

    it("gives a bar, a link, a scale cell and the root theirs", () => {
        const model = project({ readonly: true });
        expect(model.get("bar-attributes-by", { taskId: "a" })).toEqual({
            "data-gantt-part": "bar",
            "data-task-id": "a",
            "data-gantt-path": "/0/0",
            "data-readonly": "",
        });
        expect(model.get("link-attributes-by", { linkId: "l1" })).toEqual({
            "data-gantt-part": "link",
            "data-link-id": "l1",
            "data-link-type": "finish-to-start",
        });
        const day = Date.UTC(2026, 11, 1);
        expect(
            model.get("cell-attributes-by", {
                start: day,
                end: day + 864e5,
                unit: "day",
            }),
        ).toEqual({
            "data-gantt-part": "scale-cell",
            "data-date": "2026-12-01",
            "data-unit": "day",
            "data-today": "",
        });
        expect(
            model.get("cell-attributes-by", {
                start: NOW,
                end: NOW + 36e5,
                unit: "hour",
            }),
        ).toMatchObject({ "data-time": "12:00", "data-today": "" });
        expect(
            model.get("cell-attributes-by", {
                start: day + 864e5,
                end: day + 2 * 864e5,
                unit: "day",
            }),
        ).not.toHaveProperty("data-today");
        expect(model.get("root-attributes")).toEqual({
            "data-gantt-part": "root",
            role: "treegrid",
            "aria-rowcount": "6",
            "data-readonly": "",
        });
    });

    it("keeps a record the same object while its entries are the same", () => {
        const model = modelOf([
            task("a", "2026-12-01", "2026-12-02"),
            task("b", "2026-12-01", "2026-12-02"),
        ]);
        const a = model.get("row-attributes-by", { taskId: "a" });
        model.run("task.move", { taskId: "b", delta: { days: 1 } });
        expect(model.get("row-attributes-by", { taskId: "a" })).toBe(a);
        model.run("task.set-flags", {
            taskId: "a",
            flags: { editable: false },
        });
        expect(model.get("row-attributes-by", { taskId: "a" })).not.toBe(a);
        expect(
            Object.isFrozen(model.get("row-attributes-by", { taskId: "a" })),
        ).toBe(true);
    });
});
