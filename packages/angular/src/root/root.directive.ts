// `[ganttRoot]` (D11, D12): the chart's one scroll container and its treegrid, on the app's own
// element. It takes a model (or creates one from its inputs), creates the model's engine and
// attaches it to its element once rendered in a browser, and provides its parts the context they
// read their values from. Another model makes another engine, which keeps the scroll position. A
// change of the chart is on screen before the next task (zoneless Angular would render it in a
// later one): Calendar's `renderSoon`.
import {
    ApplicationRef,
    afterNextRender,
    computed,
    Directive,
    ErrorHandler,
    effect,
    inject,
    input,
    output,
    type Signal,
    signal,
    untracked,
    type WritableSignal,
} from "@angular/core";
import {
    type AnyTypes,
    affects,
    type CreateId,
    createGanttEngine,
    createGanttModel,
    createViewLog,
    type EngineEvent,
    type EngineHost,
    type GanttDocumentInput,
    type GanttEngine,
    type GanttFeatures,
    type GanttModel,
    type GanttTypes,
    type PartScope,
    type ViewChange,
} from "@fragiola/gantt";
import {
    type AnyGanttEngine,
    bindAttributes,
    bindStructuralStyle,
    eraseModel,
    flagsOf,
    GANTT_CONTEXT,
    type GanttContext,
    ganttValue,
    injectHost,
    type LayerName,
    onDestroy,
    optionalNumber,
    typedEngine,
} from "@fragiola/gantt-angular/internal";
import { type GanttRef, setGanttRef } from "../inject/create-gantt-ref";

export interface RootState {
    /** `settings.readonly` (`data-readonly`) */
    readonly: boolean;
    /** the root's computed direction is right-to-left */
    rtl: boolean;
}

type EventOf<K extends EngineEvent["type"]> = Extract<EngineEvent, { type: K }>;

const EMPTY = { version: 1, tasks: [] } as const;

/**
 * The chart (`data-gantt-part="root"`), on the element it renders in: `<div [ganttRoot]="model">`
 * (or `<div ganttRoot [defaultDocument]="doc" [features]="features">`, a model it creates). Size it
 * yourself (a height, or a flex item): it scrolls both ways. `#gantt="ganttRoot"` gives its
 * `model()`, its `engine()` and its `state()`.
 */
@Directive({
    selector: "[ganttRoot]",
    exportAs: "ganttRoot",
    providers: [
        {
            provide: GANTT_CONTEXT,
            useFactory: () => inject(GanttRootDirective).context,
        },
    ],
})
export class GanttRootDirective<
    T extends GanttTypes = AnyTypes,
    F extends GanttFeatures = readonly [],
> {
    /**
     * the model: its middleware sees every command the chart runs, its listeners every change.
     * Another model makes another engine (which keeps the scroll position). Give it, or let the
     * root create one from the inputs below (read once, when it creates it)
     */
    readonly ganttRoot = input<GanttModel<T, F> | "" | undefined>(undefined);
    /** the document of the model the root creates */
    readonly defaultDocument = input<GanttDocumentInput<T> | undefined>(
        undefined,
    );
    /** the features of the model the root creates: `[drag(), linking()]`, each from its entry */
    readonly features = input<F | undefined>(undefined);
    /** the clock of the model the root creates (D25) */
    readonly now = input<(() => number) | undefined>(undefined);
    /** the id generator of the model the root creates */
    readonly createId = input<CreateId | undefined>(undefined);
    /** the task list's column count: its `[ganttCell]`s, before the timeline cell (default 1) */
    readonly columns = input(undefined, { transform: optionalNumber });
    /** rows rendered beyond each edge of the viewport (default 4; read with each new model) */
    readonly overscanRows = input(undefined, { transform: optionalNumber });
    /** pixels of time rendered beyond each edge (default 200; read with each new model) */
    readonly overscanInline = input(undefined, { transform: optionalNumber });
    /** the frames, timers and observer the engine uses instead of the window's (tests) */
    readonly host = input<Partial<EngineHost> | undefined>(undefined);
    /** access to the model and the engine from outside the root (`createGanttRef`, `injectGanttRef`) */
    readonly ganttRef = input<GanttRef<T, F> | undefined>(undefined);

    /** a press on a task's row or bar that did not become a gesture */
    readonly taskClick = output<EventOf<"task-click">>();
    /** a press on a link that did not become a gesture */
    readonly linkClick = output<EventOf<"link-click">>();
    /** what a keyboard gesture did, for the app's own live region */
    readonly announce = output<EventOf<"announce">>();

    private readonly element = injectHost();
    /** the model the root created, once it needed one */
    private own: GanttModel<T, F> | undefined;
    /** the engine the last one replaced hands its viewport to the next */
    private last: AnyGanttEngine | undefined;
    private readonly log = createViewLog();
    private readonly version = signal(0);
    /** a signal per part scope, set on the changes that may change it */
    private readonly scopes = {
        window: signal(0),
        layout: signal(0),
        row: signal(0),
        bar: signal(0),
        link: signal(0),
        preview: signal(0),
        model: signal(0),
    } satisfies Record<PartScope, WritableSignal<number>>;
    private readonly rendered = signal(false);
    private readonly layerElements = {
        rows: signal<Element | null>(null),
        links: signal<Element | null>(null),
    };
    private readonly warned = new Set<string>();
    private readonly application = inject(ApplicationRef);
    private readonly errorHandler = inject(ErrorHandler);
    private renderQueued = false;

    /** the root's model: its `ganttRoot` input, or the one it created from the other inputs */
    readonly model: Signal<GanttModel<T, F>> = computed(() => {
        const given = this.ganttRoot();
        if (given) return given;
        if (!this.own) this.own = untracked(() => this.createOwnModel());
        return this.own;
    });
    private readonly erased = computed(() => eraseModel(this.model()));

    /** the engine of the root's model: screen actions and screen facts */
    readonly engine: Signal<GanttEngine<T, F>>;
    private readonly erasedEngine: Signal<AnyGanttEngine> = computed(() => {
        const model = this.erased();
        return untracked(() => {
            const view = this.last?.get("viewport");
            const overscanRows = this.overscanRows();
            const overscanInline = this.overscanInline();
            const host = this.host();
            const engine = createGanttEngine(model, {
                columns: this.columns() ?? 1,
                ...(overscanRows !== undefined && { overscanRows }),
                ...(overscanInline !== undefined && { overscanInline }),
                ...(host && { host }),
                ...(view && {
                    scroll: {
                        inline: view.scrollInline,
                        block: view.scrollBlock,
                    },
                }),
            }) as AnyGanttEngine;
            this.last = engine;
            return engine;
        });
    });

    /** what the parts read */
    readonly context: GanttContext = {
        model: this.erased,
        engine: this.erasedEngine,
        version: this.version.asReadonly(),
        changes: this.scopes,
        changedSince: this.log.changedSince,
        rendered: this.rendered.asReadonly(),
        layers: {
            rows: this.layerElements.rows.asReadonly(),
            links: this.layerElements.links.asReadonly(),
        },
        setLayer: (name: LayerName, element: Element | null) =>
            this.layerElements[name].set(element),
        commands: computed(
            () =>
                new Set(
                    this.erased()
                        .get("commands")
                        .map((command) => command.name),
                ),
            { equal: (a, b) => [...a].join() === [...b].join() },
        ),
        warn: (message) => this.warn(message),
    };

    private readonly attributes = ganttValue(
        this.context,
        () => this.erasedEngine().get("root-attributes"),
        "model",
    );
    private readonly rtl = ganttValue(
        this.context,
        () => this.erasedEngine().is("rtl"),
        "model",
    );

    /** what the root shows (`#gantt="ganttRoot"`, then `gantt.state().readonly`) */
    readonly state: Signal<RootState> = computed(() => ({
        readonly: false,
        ...flagsOf(this.attributes()),
        rtl: this.rtl(),
    }));

    constructor() {
        this.engine = computed(() => typedEngine<T, F>(this.erasedEngine()));
        bindAttributes(this.element, this.attributes);
        bindStructuralStyle(this.element, () => ({
            position: "relative",
            overflow: "auto",
        }));

        // the engine and the subscriptions once the root is rendered in a browser: a server render
        // subscribes to nothing (a model may be shared by requests) and attaches nothing
        afterNextRender(() => this.rendered.set(true));

        effect((onCleanup) => {
            if (!this.rendered()) return;
            const model = this.erased();
            untracked(() => {
                onCleanup(model.subscribe(() => this.changed()));
                // a commit between the first render and the subscription is read again
                this.changed();
            });
        });

        effect((onCleanup) => {
            if (!this.rendered()) return;
            const engine = this.erasedEngine();
            untracked(() => {
                const stop = engine.subscribe((event) => this.emit(event));
                engine.adapter.attach(this.element);
                this.changed();
                onCleanup(() => {
                    stop();
                    engine.adapter.detach();
                });
            });
        });

        effect(() => {
            const columns = this.columns() ?? 1;
            untracked(this.erasedEngine).adapter.configure({ columns });
        });

        // the gantt ref: the model and the engine while rendered
        effect((onCleanup) => {
            const ref = this.ganttRef();
            if (!ref || !this.rendered()) return;
            const handle = { model: this.model(), engine: this.engine() };
            untracked(() => {
                setGanttRef(ref, handle);
                onCleanup(() => setGanttRef(ref, null));
            });
        });

        onDestroy(() => {
            this.rendered.set(false);
        });
    }

    /** The model the root creates from its inputs (read once). */
    private createOwnModel(): GanttModel<T, F> {
        const features = this.features();
        const now = this.now();
        const createId = this.createId();
        return createGanttModel<T, F>(
            (this.defaultDocument() ?? EMPTY) as GanttDocumentInput<T>,
            {
                ...(features && { features }),
                ...(now && { now }),
                ...(createId && { createId }),
            } as never,
        );
    }

    /** An engine event: its output, or a render of its view change. */
    private emit(event: EngineEvent): void {
        switch (event.type) {
            case "change":
                this.changed(event.view);
                break;
            case "task-click":
                this.taskClick.emit(event);
                break;
            case "link-click":
                this.linkClick.emit(event);
                break;
            case "announce":
                this.announce.emit(event);
                break;
        }
    }

    /** The model or the engine changed: the parts read again, rendered before the next task. */
    private changed(view?: ViewChange): void {
        this.log.add(view);
        const version = this.log.version();
        this.version.set(version);
        for (const scope in this.scopes) {
            if (affects(view, scope as PartScope))
                this.scopes[scope as PartScope].set(version);
        }
        this.renderSoon();
    }

    /**
     * Renders a change of the chart before the next task (a microtask), as Vue and Svelte flush
     * theirs (Calendar's and Flow's `renderSoon`): zoneless Angular would render it in a later task
     * (a timeout or a frame), so a key press or a drop would still show the old view to whatever
     * reads the page right after it (an assistive technology, a test, the app's next handler).
     * One render per root and task, however many commits and view changes it had; none once the
     * application is destroyed. An error of that render goes to the app's `ErrorHandler`, as one
     * of Angular's own scheduled renders does.
     */
    private renderSoon(): void {
        if (this.renderQueued) return;
        this.renderQueued = true;
        queueMicrotask(() => {
            this.renderQueued = false;
            if (this.application.destroyed) return;
            try {
                this.application.tick();
            } catch (error) {
                this.errorHandler.handleError(error);
            }
        });
    }

    private warn(message: string): void {
        if (this.warned.has(message)) return;
        this.warned.add(message);
        console.warn(`[@fragiola/gantt-angular] ${message}`);
    }
}
