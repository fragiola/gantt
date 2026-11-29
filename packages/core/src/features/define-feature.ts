// A feature (D2, `architecture/features.md`): a plain object a factory makes, whose contributions
// the core composes once, when a model is created. Every part is optional.
import type { CommandDefinition } from "../commands/define";
import type { CommandResult } from "../commands/types";
import type { GanttSettings } from "../document/types";
import type { EngineContribution, EngineKit } from "../engine/types";
import type { Draft } from "../model/draft";
import type { ScaleRow } from "../scale/cells";
import type { Queries } from "../state/queries";
import type { GanttState } from "../state/state";
import type { FeatureName } from "./types";

/** A record of part attributes (`data-*`, `aria-*`, `role`): a boolean is present as `""`. */
export type Attributes = Readonly<Record<string, string>>;

/** Time as a feature counts it (`workingTime()`): what the core's moves and the scheduling use. */
export interface TimeOps {
    /** the first working moment at or after `t` */
    startAt(t: number): number;
    /** the end keeping the working duration of `[start, end)` from a new start */
    moveEnd(start: number, end: number, newStart: number): number;
    /** the working minutes in `[start, end)` */
    duration(start: number, end: number): number;
    /** `t` plus signed working minutes */
    add(t: number, minutes: number): number;
    /** whether `[start, end)` holds no working time */
    nonWorking(start: number, end: number): boolean;
}

/** What a part's attributes record gets from a feature, written into `into`. */
export type AttributeContribution<K> = (
    into: Record<string, string>,
    key: K,
    state: GanttState,
    q: Queries,
) => void;

/** A feature's controlled root prop: read with a `get` key, changed with a command. */
export interface RootProp {
    readonly get: string;
    readonly command: string;
    /** the payload field the value goes in */
    readonly field: string;
}

/** What a feature contributes. */
export interface FeatureSpec<N extends FeatureName = FeatureName> {
    readonly name: N;
    /** the features it builds on: a missing one fails at creation */
    readonly requires?: readonly FeatureName[];
    readonly commands?: readonly CommandDefinition[];
    readonly get?: Readonly<
        Record<
            string,
            (state: GanttState, payload: never, q: Queries) => unknown
        >
    >;
    readonly is?: Readonly<
        Record<
            string,
            (state: GanttState, payload: never, q: Queries) => boolean
        >
    >;
    /** its state slice's initial value (`state[name]`) */
    readonly init?: (state: GanttState) => unknown;
    /** keeps its state to its rules after every command, and once at creation (`load`) */
    readonly rule?: (
        d: Draft,
        q: Queries,
        load: boolean,
    ) => CommandResult<never> | undefined;
    /** the time it counts (working time), from the settings */
    readonly time?: (settings: GanttSettings) => TimeOps;
    /** the scale and cell width it sets (zoom) */
    readonly layout?: (
        state: GanttState,
    ) =>
        | { readonly scales: readonly ScaleRow[]; readonly cellWidth: number }
        | undefined;
    readonly attributes?: {
        readonly row?: AttributeContribution<string>;
        readonly bar?: AttributeContribution<string>;
        readonly link?: AttributeContribution<string>;
        readonly cell?: AttributeContribution<{
            readonly start: number;
            readonly end: number;
        }>;
        readonly root?: AttributeContribution<undefined>;
    };
    readonly rootProps?: Readonly<Record<string, RootProp>>;
    /** its engine part (keys, presses, wheel, view state), made once per engine */
    readonly engine?: (kit: EngineKit) => EngineContribution;
}

/** A feature, as its factory returns it. */
export type GanttFeature<N extends FeatureName = FeatureName> = FeatureSpec<N>;

/** Declares a feature (the identity, typed). */
export const defineFeature = <N extends FeatureName>(
    spec: FeatureSpec<N>,
): GanttFeature<N> => spec;
