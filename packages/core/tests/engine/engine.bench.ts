// @vitest-environment jsdom
// Benches (Issue #5) at 10k tasks and 10k links: the layout of the visible window ≤ 4 ms (its rows,
// cells, links and every visible part's geometry and attributes, after a scroll); one drag frame
// ≤ 4 ms of core work; one zoom step ≤ 8 ms. Each budget is the median, about twice a developer
// machine's.
import { afterAll, test } from "vitest";
import { drag } from "../../src/drag/index";
import { zoom } from "../../src/zoom/index";
import { budget, median } from "../bench/median";
import { largeDocument } from "../fixture";
import { mount, unmountAll } from "./harness";

afterAll(unmountAll);

const json = largeDocument(100, 100);

test("the visible window's layout after a scroll: ≤ 4 ms", () => {
    const m = mount(json, { features: [drag()] });
    m.paused = true;
    let block = 0;
    const ms = median(
        () => {
            block = (block + 3600) % 300_000;
            m.scroll(2000, block);
            const { engine, model } = m;
            engine.get("visible-cells");
            for (const { row } of engine.get("visible-rows")) {
                model.get("bar-by", { taskId: row.taskId });
                engine.get("row-attributes-by", { taskId: row.taskId });
                engine.get("bar-attributes-by", { taskId: row.taskId });
            }
            for (const linkId of engine.get("visible-links"))
                model.get("link-path-by", { linkId });
        },
        { runs: 51, warmup: 5, label: "visible window layout (10k + 10k)" },
    );
    budget(ms, 4);
});

test("one drag frame: ≤ 4 ms of core work", () => {
    const m = mount(json, { features: [drag()] });
    m.scroll(1000, 50 * 101 * 36);
    m.paused = true;
    const bar = m.part("t50-0", "bar");
    const [x, y] = m.at(
        "2026-02-20",
        m.model.get("row-index-by", { taskId: "t50-0" }),
    );
    m.pointer("pointerdown", bar, x, y);
    m.pointer("pointermove", m.root, x + 10, y);
    let dx = 0;
    const ms = median(
        () => {
            dx = (dx + 40) % 400;
            m.pointer("pointermove", m.root, x + 10 + dx, y);
            m.flush();
            return m.engine.get("drag-preview");
        },
        { runs: 101, warmup: 10, label: "drag frame (10k + 10k)" },
    );
    budget(ms, 4);
});

test("one zoom step: ≤ 8 ms", () => {
    const m = mount(json, { features: [zoom()] });
    m.paused = true;
    let zoomIn = true;
    const ms = median(
        () => {
            m.model.run(zoomIn ? "zoom.in" : "zoom.out", {});
            zoomIn = !zoomIn;
            m.flush();
            m.engine.get("visible-cells");
            for (const { row } of m.engine.get("visible-rows"))
                m.model.get("bar-by", { taskId: row.taskId });
        },
        { runs: 51, warmup: 5, label: "zoom step (10k + 10k)" },
    );
    budget(ms, 8);
});
