// Vue port of the Fragiola UI switch (examples/react/src/components/ui/switch.tsx): the same parts,
// `data-slot`s, classes and palette roles (the `choice` family's `track` and `thumb`), over Reka
// UI's Switch: a `button` of role `switch` with `aria-checked`. Shaped like Calendar's Vue
// checkbox (fragiola/calendar, examples/vue/src/components/ui/checkbox.ts), same author and
// licence.
//
// What differs from the React one, and why:
//   - Fragiola Primitives marks the state with `data-checked`/`data-unchecked`; Reka UI with
//     `data-state`. The root and the thumb add those attributes, so the `choice` classes (the
//     track's `checked` fill, the thumb's `data-checked:translate-x-4`) are the React ones.
//   - `checked` is a prop, as React's; a change is `@checked-change="(checked) => …"` (React's
//     `onCheckedChange`, without its details: Reka UI tells the new state only), and
//     `v-model:checked` binds it.
//   - The thumb is Reka UI's `span` (React's is a `div`): `block` in its classes makes it one.

import {
    injectSwitchRootContext,
    SwitchRoot as SwitchRootPrimitive,
    SwitchThumb as SwitchThumbPrimitive,
} from "reka-ui";
import { defineComponent, h, mergeProps } from "vue";
import { choice } from "#/components/families/choice";
import { cn } from "#/lib/cn";

const SwitchRoot = defineComponent({
    name: "SwitchRoot",
    inheritAttrs: false,
    props: {
        checked: { type: Boolean, default: false },
        disabled: { type: Boolean, default: false },
    },
    emits: {
        checkedChange: (_checked: boolean) => true,
        "update:checked": (_checked: boolean) => true,
    },
    setup(props, { attrs, slots, emit }) {
        return () => {
            const { class: className, ...rest } = attrs;
            return h(
                SwitchRootPrimitive,
                // the consumer's listeners merged with the switch's own, never replaced
                mergeProps(rest, {
                    "data-slot": "switch",
                    modelValue: props.checked,
                    disabled: props.disabled,
                    "data-checked": props.checked ? "" : undefined,
                    "data-unchecked": props.checked ? undefined : "",
                    "onUpdate:modelValue": (value: unknown) => {
                        emit("update:checked", value === true);
                        emit("checkedChange", value === true);
                    },
                    class: cn(choice.track(), className as string),
                }),
                slots,
            );
        };
    },
});

const SwitchThumb = defineComponent({
    name: "SwitchThumb",
    inheritAttrs: false,
    setup(_, { attrs }) {
        const root = injectSwitchRootContext();
        return () => {
            const checked = root.checked.value;
            return h(SwitchThumbPrimitive, {
                "data-slot": "switch-thumb",
                "data-checked": checked ? "" : undefined,
                "data-unchecked": checked ? undefined : "",
                ...attrs,
                class: cn(choice.thumb(), attrs.class as string),
            });
        };
    },
});

export const Switch = {
    Root: SwitchRoot,
    Thumb: SwitchThumb,
};
