// The engine's types a feature's engine part uses (D11, D12, D14): filled in by the engine.

/** What the engine lends a feature's engine part. */
export interface EngineKit {
    readonly id: number;
}

/** What a feature's engine part contributes. */
export interface EngineContribution {
    readonly get?: Readonly<Record<string, () => unknown>>;
}
