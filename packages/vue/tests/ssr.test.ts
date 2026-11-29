// @vitest-environment node
// A server render, as packages/react's: the chart renders its markup before any measure, with no
// document (the engine attaches on the client only).
import { describe, expect, it } from "vitest";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { Chart, chartProps, project } from "./gantt";

describe("a server render", () => {
    it("renders the treegrid and its bars without a document", async () => {
        const model = project();
        const html = await renderToString(
            createSSRApp({ render: () => h(Chart, chartProps(model)) }),
        );
        expect(html).toContain('data-gantt-part="root"');
        expect(html).toContain('role="treegrid"');
        expect(html).toContain('data-gantt-part="scale"');
        expect(html).toContain('data-gantt-part="bar"');
    });
});
