// @fragiola/gantt: the framework-free core. The opt-in features each have their own entry
// (`@fragiola/gantt/<feature>`), which this one never imports.
export type {
    CommandContext,
    CommandError,
    CommandErrorCode,
    CommandEvent,
    CommandListener,
    CommandResult,
    CoreCommands,
    Middleware,
    RunOptions,
    SettingsPatch,
    TaskInput,
    TaskPatch,
    TimeDelta,
} from "./commands/types";
export type { DatePart } from "./dates/parts";
export {
    formatPlainDate,
    type PlainDate,
    parsePlainDate,
} from "./dates/plain-date";
export type { ScaleUnit } from "./dates/units";
export type { CreateId } from "./document/id-source";
export type {
    AnyTypes,
    GanttDocument,
    GanttLink,
    GanttRange,
    GanttSettings,
    GanttTask,
    GanttTypes,
    LinkType,
    TaskFlags,
    TaskType,
    WorkingTimeSettings,
} from "./document/types";
export { GanttValidationError } from "./document/validate-gantt";
export {
    createGanttEngine,
    type EngineActions,
    type EngineAdapter,
    type EngineQueries,
    type GanttEngine,
    type GanttEngineOptions,
} from "./engine/gantt-engine";
export type { EngineHost } from "./engine/host";
export type {
    ContentPoint,
    EngineContribution,
    EngineEvent,
    EngineKit,
    Focus,
    GanttWindow,
    Gesture,
    PartScope,
    PartTarget,
    ViewChange,
    Viewport,
    VisibleRow,
} from "./engine/types";
export {
    affects,
    createViewLog,
    type ViewLog,
} from "./engine/view-change";
export {
    type Attributes,
    defineFeature,
    type FeatureSpec,
    type GanttFeature,
    type TimeOps,
} from "./features/define-feature";
export { FEATURE_KEYS } from "./features/keys";
export type {
    DragPreview,
    DropIndicator,
    FeatureName,
    LinkPreview,
    PreviewSpan,
    ZoomLevel,
} from "./features/types";
export type { LinkPath, LogicalPoint } from "./layout/link-path";
export {
    createGanttModel,
    type GanttDocumentInput,
    type GanttModelOptions,
    validateGantt,
} from "./model/gantt-model";
export type {
    CommandInfo,
    CoreQueries,
    CoreQuestions,
    DispatchOptions,
    GanttFeatures,
    GanttModel,
} from "./model/types";
export type { Axis } from "./scale/axis";
export type { ScaleCell, ScaleRow } from "./scale/cells";
export type { JsonSchema, ValidationIssue } from "./schema/json-schema";
export type { Bar, Row } from "./state/derived";
export type { ResolvedSettings } from "./state/settings";
export type { GanttState, GanttView } from "./state/state";
export type { Span } from "./state/times";
