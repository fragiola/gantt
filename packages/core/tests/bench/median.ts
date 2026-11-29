// The benches' clock: the median milliseconds of a run (`performance.now`), after a warm-up, so a
// bench's target holds against the typical run, not the first (JIT) or an outlier (GC). Each bench
// prints its median, which `pnpm bench` shows and CI copies into the job summary.

/** The median of `runs` timed calls of `fn`, after `warmup` untimed ones, in milliseconds. */
export function median(
    fn: () => unknown,
    {
        runs = 31,
        warmup = 5,
        label,
    }: { runs?: number; warmup?: number; label?: string } = {},
): number {
    for (let i = 0; i < warmup; i++) fn();
    const times: number[] = [];
    for (let i = 0; i < runs; i++) {
        const start = performance.now();
        fn();
        times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    const ms = times[Math.floor(times.length / 2)] ?? 0;
    if (label !== undefined)
        console.log(`bench ${label}: ${ms.toFixed(3)} ms (median of ${runs})`);
    return ms;
}

/**
 * Holds a timing to its target locally. On a shared CI runner (`CI` set) timings are noisy: the
 * bench reports its median there and the deterministic work-count tests are the gate
 * (`architecture/size-and-performance.md#enforcement`).
 */
export function budget(ms: number, target: number): void {
    const env = (
        globalThis as { process?: { env: Record<string, string | undefined> } }
    ).process?.env;
    if (env?.CI) return;
    if (ms > target)
        throw new Error(
            `${ms.toFixed(3)} ms is over its target of ${target} ms`,
        );
}
