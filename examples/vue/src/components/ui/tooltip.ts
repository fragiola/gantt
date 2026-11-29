// Vue port of the Fragiola UI tooltip (examples/react/src/components/ui/tooltip.tsx): the same
// parts, `data-slot`s, classes and palette roles (the `popup` family's `tooltip` member: inverted,
// compact, fade-only), over Reka UI's Tooltip. Shaped like Calendar's Vue popover
// (fragiola/calendar, examples/vue/src/components/ui/popover.ts), same author and licence.
//
// What differs from the React one, and why:
//   - React's `render` on the trigger is `as-child`: `<Tooltip.Trigger as-child><span
//     :class="…" /></Tooltip.Trigger>` (Reka UI's trigger is a `button` otherwise).
//   - `Tooltip.Provider` and `Tooltip.Root` render no element (Reka UI's), so they carry no
//     `data-slot`; the provider coordinates the delay between the tooltips under it, as React's.
//   - Reka UI's content is the floating box, its text repeated in a visually hidden
//     `role="tooltip"` element (what the trigger's `aria-describedby` points at), where Fragiola
//     Primitives gives the popup the role itself. Reka UI marks the box with `data-state`
//     (`delayed-open`, `instant-open`); `data-instant` is added for the instant one, so the
//     `popup.tooltip` classes skip the fade as React's do. Reka UI's positioner wrapper takes the
//     content's `z-index` (`z-50`, in `popup.tooltip`).
//   - The placement props are the React ones (`side`, `sideOffset` default 4, `align`,
//     `alignOffset`), with Base UI's collision padding (POSITIONER_DEFAULTS).

import {
    injectTooltipRootContext,
    TooltipContent as TooltipContentPrimitive,
    TooltipPortal,
    TooltipProvider as TooltipProviderPrimitive,
    TooltipRoot as TooltipRootPrimitive,
    TooltipTrigger as TooltipTriggerPrimitive,
} from "reka-ui";
import { defineComponent, h, type PropType } from "vue";
import { popup } from "#/components/families/popup";
import { cn } from "#/lib/cn";

const TooltipProvider = defineComponent({
    name: "TooltipProvider",
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
        return () => h(TooltipProviderPrimitive, attrs, slots);
    },
});

const TooltipRoot = defineComponent({
    name: "TooltipRoot",
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
        return () => h(TooltipRootPrimitive, attrs, slots);
    },
});

const TooltipTrigger = defineComponent({
    name: "TooltipTrigger",
    inheritAttrs: false,
    setup(_, { attrs, slots }) {
        return () =>
            h(
                TooltipTriggerPrimitive,
                { "data-slot": "tooltip-trigger", ...attrs },
                slots,
            );
    },
});

const TooltipContent = defineComponent({
    name: "TooltipContent",
    inheritAttrs: false,
    props: {
        align: {
            type: String as PropType<"start" | "center" | "end">,
            default: "center",
        },
        alignOffset: { type: Number, default: 0 },
        side: {
            type: String as PropType<"top" | "right" | "bottom" | "left">,
            default: "top",
        },
        sideOffset: { type: Number, default: 4 },
    },
    setup(props, { attrs, slots }) {
        const root = injectTooltipRootContext();
        return () =>
            h(TooltipPortal, null, {
                default: () =>
                    h(
                        TooltipContentPrimitive,
                        {
                            "data-slot": "tooltip-content",
                            align: props.align,
                            alignOffset: props.alignOffset,
                            side: props.side,
                            sideOffset: props.sideOffset,
                            // Base UI's collision padding, as POSITIONER_DEFAULTS
                            collisionPadding: 5,
                            "data-instant":
                                root.stateAttribute.value === "instant-open"
                                    ? ""
                                    : undefined,
                            ...attrs,
                            class: cn(popup.tooltip(), attrs.class as string),
                        },
                        slots,
                    ),
            });
    },
});

export const Tooltip = {
    Provider: TooltipProvider,
    Root: TooltipRoot,
    Trigger: TooltipTrigger,
    Content: TooltipContent,
};
