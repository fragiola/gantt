// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { selection } from "../../src/selection/index";
import { mount, unmountAll } from "../engine/harness";
import { doc, task } from "../fixture";

afterEach(unmountAll);

const chart = (mode?: "single" | "multiple") =>
    mount(
        doc(
            ["a", "b", "c", "d"].map((id) =>
                task(id, "2026-12-01", "2026-12-02"),
            ),
        ),
        { features: [selection(mode ? { mode } : {})] },
    );
const click = (el: Element, init: MouseEventInit = {}) =>
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, ...init }));

describe("selection() by pointer and keyboard (D23)", () => {
    it("selects on click, toggles with Ctrl/Cmd, extends with Shift", () => {
        const m = chart();
        click(m.part("b", "cell"));
        expect(m.model.get("selected-task-ids")).toEqual(["b"]);
        click(m.part("d", "bar"), { ctrlKey: true });
        expect(m.model.get("selected-task-ids")).toEqual(["b", "d"]);
        click(m.part("d", "bar"), { metaKey: true });
        expect(m.model.get("selected-task-ids")).toEqual(["b"]);
        // the anchor is the last task toggled: d
        click(m.part("b", "cell"), { shiftKey: true });
        expect(m.model.get("selected-task-ids")).toEqual(["b", "c", "d"]);
    });

    it("toggles the focused row with Space and extends with Shift+Up/Down", () => {
        const m = chart();
        m.engine.run("focus-task", { taskId: "a" });
        m.flush();
        m.key(" ");
        expect(m.model.get("selected-task-ids")).toEqual(["a"]);
        m.key("ArrowDown", { shiftKey: true });
        m.key("ArrowDown", { shiftKey: true });
        expect(m.model.get("selected-task-ids")).toEqual(["a", "b", "c"]);
        expect(m.engine.get("focus")?.taskId).toBe("c");
        m.key(" ");
        expect(m.model.get("selected-task-ids")).toEqual(["a", "b"]);
    });

    it("keeps one task in single mode", () => {
        const m = chart("single");
        click(m.part("a", "cell"));
        click(m.part("b", "cell"), { ctrlKey: true });
        expect(m.model.get("selected-task-ids")).toEqual(["b"]);
    });
});
