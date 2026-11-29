// Every command of the core, in the order `model.get("commands")` lists them (an installed
// feature's follow).
import type { CommandDefinition } from "./define";
import { linkAdd, linkRemove, linkUpdate } from "./link";
import { batch, settingsSet, viewSetRange } from "./settings";
import {
    taskAdd,
    taskMove,
    taskRemove,
    taskResize,
    taskSetData,
    taskSetExpanded,
    taskSetFlags,
    taskSetProgress,
    taskUpdate,
} from "./task";

export const COMMANDS: readonly CommandDefinition[] = [
    taskAdd,
    taskUpdate,
    taskMove,
    taskResize,
    taskSetProgress,
    taskRemove,
    taskSetExpanded,
    taskSetData,
    taskSetFlags,
    linkAdd,
    linkUpdate,
    linkRemove,
    settingsSet,
    viewSetRange,
    batch,
];
