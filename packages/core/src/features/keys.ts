// The names each feature owns (D2, tree's `FEATURE_KEYS`): its commands, `get` and `is` keys, engine
// keys, and its fields on tasks, links and settings. The core reads it to refuse an uninstalled
// feature's name with the feature named (`not_found`, a document issue), so the table is in the main
// entry; the code of each feature stays in its own.
import type { FeatureName } from "./types";

/** What a feature owns, by kind of name. */
export interface OwnedKeys {
    readonly commands?: readonly string[];
    readonly get?: readonly string[];
    readonly is?: readonly string[];
    readonly engineGet?: readonly string[];
    readonly tasks?: readonly string[];
    readonly links?: readonly string[];
    readonly settings?: readonly string[];
}

export const FEATURE_KEYS: Readonly<Record<FeatureName, OwnedKeys>> = {
    selection: {
        commands: ["selection.set"],
        get: ["selected-task-ids"],
        is: ["task-selected"],
    },
    drag: { engineGet: ["drag-preview"] },
    linking: { engineGet: ["link-preview"] },
    zoom: {
        commands: ["zoom.set", "zoom.in", "zoom.out"],
        get: ["zoom-level", "zoom-levels"],
    },
    workingTime: { is: ["time-working"], settings: ["workingTime"] },
    scheduling: { commands: ["project.schedule"], links: ["lag"] },
    criticalPath: {
        get: ["critical-tasks", "task-slack-by"],
        is: ["task-critical", "link-critical"],
    },
    baselines: {
        commands: ["task.set-baseline", "project.set-baseline"],
        get: ["baseline-bar-by"],
        tasks: ["baseline"],
    },
    reorder: {
        commands: ["task.reorder", "task.indent", "task.outdent"],
        engineGet: ["drop-indicator"],
    },
};

/** The feature that owns `name` of `kind` and is not in `installed`, if any. */
export function missingOwner(
    kind: keyof OwnedKeys,
    name: string,
    installed: ReadonlySet<string>,
): string | undefined {
    for (const [feature, keys] of Object.entries(FEATURE_KEYS)) {
        if (!installed.has(feature) && keys[kind]?.includes(name))
            return feature;
    }
    return undefined;
}

/** The message of a name whose feature is not installed. */
export const requires = (feature: string): string => `requires ${feature}()`;
