import { defineConfig } from "tsdown";

export default defineConfig({
    // the main entry, and one entry per opt-in feature (`@fragiola/gantt/<feature>`): the main
    // entry never imports a feature's code (scripts/check-features.ts checks the built chunks)
    entry: {
        index: "src/index.ts",
        selection: "src/selection/index.ts",
        drag: "src/drag/index.ts",
        linking: "src/linking/index.ts",
        zoom: "src/zoom/index.ts",
        "working-time": "src/working-time/index.ts",
        scheduling: "src/scheduling/index.ts",
        "critical-path": "src/critical-path/index.ts",
        baselines: "src/baselines/index.ts",
        reorder: "src/reorder/index.ts",
    },
    format: "esm",
    platform: "browser",
    dts: true,
    sourcemap: true,
    clean: true,
});
