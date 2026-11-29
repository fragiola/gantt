// @vitest-environment jsdom

import { createGanttModel } from "@fragiola/gantt-vue";
import { mount } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, nextTick } from "vue";
import { launchPlan, now, type Types } from "../src/examples/_kit/data";
import { useModelValue } from "../src/examples/_kit/model";
import { useThemeRowHeight } from "../src/examples/_kit/theme";

// The kit's composables, the Vue edition of examples/react's hooks: a model value read outside the
// chart, updated only when it changes, and the theme's row height handed to the model.

afterEach(() => {
    document.body.removeAttribute("style");
    delete document.body.dataset.exampleTheme;
});

describe("useModelValue", () => {
    it("reads the model after every commit, and changes only with the value", async () => {
        const model = createGanttModel<Types>(launchPlan(), { now });
        let renders = 0;
        const wrapper = mount(
            defineComponent({
                setup() {
                    const readonly = useModelValue(model, (m) =>
                        m.is("readonly"),
                    );
                    return () => {
                        renders++;
                        return h("output", String(readonly.value));
                    };
                },
            }),
        );
        expect(wrapper.text()).toBe("false");
        model.run("task.update", {
            taskId: "design",
            fields: { progress: 0.5 },
        });
        await nextTick();
        expect(renders).toBe(1);
        model.run("settings.set", { settings: { readonly: true } });
        await nextTick();
        expect(wrapper.text()).toBe("true");
        wrapper.unmount();
    });
});

describe("useThemeRowHeight", () => {
    it("sets the theme's --gt-row-height on the model, and again when the theme changes", async () => {
        const model = createGanttModel<Types>(launchPlan(), { now });
        document.body.style.setProperty("--gt-row-height", "44px");
        const wrapper = mount(
            defineComponent({
                setup() {
                    useThemeRowHeight(model);
                    return () => h("div");
                },
            }),
        );
        expect(model.get("row-height")).toBe(44);
        document.body.style.setProperty("--gt-row-height", "30px");
        document.body.dataset.exampleTheme = "terminal";
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(model.get("row-height")).toBe(30);
        wrapper.unmount();
    });
});
