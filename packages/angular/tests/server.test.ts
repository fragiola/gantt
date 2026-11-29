// @vitest-environment node
// A server render (`@angular/platform-server`, zoneless), as packages/vue's: the treegrid, its rows
// and their bars from the model's state and the engine's first window, with no subscription to the
// model (a server's model may be shared by requests) and no engine attached.
import { Component, provideZonelessChangeDetection } from "@angular/core";
import {
    type BootstrapContext,
    bootstrapApplication,
} from "@angular/platform-browser";
import {
    provideServerRendering,
    renderApplication,
} from "@angular/platform-server";
import { describe, expect, it } from "vitest";
import { Chart, project } from "./gantt";

describe("a server render", () => {
    it("renders the treegrid and its bars, and subscribes to nothing", async () => {
        const model = project();
        const subscribe = model.subscribe;
        let subscriptions = 0;
        Object.defineProperty(model, "subscribe", {
            value: (listener: Parameters<typeof subscribe>[0]) => {
                subscriptions++;
                return subscribe(listener);
            },
        });
        @Component({
            selector: "app-root",
            imports: [Chart],
            template: `<test-chart [model]="model" />`,
        })
        class App {
            readonly model = model;
        }
        const html = await renderApplication(
            (context: BootstrapContext) =>
                bootstrapApplication(
                    App,
                    {
                        providers: [
                            provideZonelessChangeDetection(),
                            provideServerRendering(),
                        ],
                    },
                    context,
                ),
            {
                document:
                    "<!doctype html><html><body><app-root></app-root></body></html>",
                url: "/",
            },
        );
        expect(html).toContain('role="treegrid"');
        expect(html.match(/data-gantt-part="row"/g)).toHaveLength(4);
        expect(html.match(/data-gantt-part="bar"/g)).toHaveLength(4);
        expect(html).toContain('data-gantt-part="link"');
        expect(subscriptions).toBe(0);
    });
});
