// The registry (D2): the features of a model composed once at creation (requirements checked, the
// list fixed), and the model's composed features kept beside it for its engine, so the model's
// surface stays its verbs.
import type { CommandDefinition } from "../commands/define";
import type { GanttSettings } from "../document/types";
import type { GanttFeature, TimeOps } from "./define-feature";

/** The features of one model, composed. */
export interface Composed {
    readonly list: readonly GanttFeature[];
    readonly installed: ReadonlySet<string>;
    readonly commands: ReadonlyMap<string, CommandDefinition>;
    readonly get: ReadonlyMap<string, NonNullable<GanttFeature["get"]>[string]>;
    readonly is: ReadonlyMap<string, NonNullable<GanttFeature["is"]>[string]>;
    readonly time: ((settings: GanttSettings) => TimeOps) | undefined;
    readonly layout: GanttFeature["layout"];
}

/** Composes a feature list; a missing requirement or a feature listed twice throws. */
export function compose(list: readonly GanttFeature[] = []): Composed {
    const installed = new Set<string>();
    const commands = new Map<string, CommandDefinition>();
    const get = new Map();
    const is = new Map();
    let time: Composed["time"];
    let layout: Composed["layout"];
    for (const feature of list) {
        if (installed.has(feature.name)) {
            throw new Error(`feature "${feature.name}" is installed twice`);
        }
        installed.add(feature.name);
        for (const command of feature.commands ?? [])
            commands.set(command.name, command);
        for (const [key, fn] of Object.entries(feature.get ?? {}))
            get.set(key, fn);
        for (const [key, fn] of Object.entries(feature.is ?? {}))
            is.set(key, fn);
        time ??= feature.time;
        layout ??= feature.layout;
    }
    for (const feature of list) {
        for (const needed of feature.requires ?? []) {
            if (!installed.has(needed)) {
                throw new Error(
                    `feature "${feature.name}" requires feature "${needed}": install it too`,
                );
            }
        }
    }
    return { list, installed, commands, get, is, time, layout };
}

const registry = new WeakMap<object, Composed>();

/** Keeps a model's composed features for its engine. */
export const register = (model: object, composed: Composed): void => {
    registry.set(model, composed);
};

/** A model's composed features. */
export const composedOf = (model: object): Composed =>
    registry.get(model) ?? compose();
