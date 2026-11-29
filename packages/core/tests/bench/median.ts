// The benches' clock: the median milliseconds of a run (`performance.now`), after a warm-up, so a
// bench reports the typical run, not the first (JIT) or an outlier (GC). Each bench prints its
// median, which `pnpm bench` shows and CI copies into the job summary: a report, never a gate.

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
