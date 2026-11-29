import { defineConfig } from "tsdown";

export default defineConfig({
    // the main entry and one entry per feature (`@fragiola/gantt-react/<feature>`): the main entry
    // never imports a feature's code (scripts/check-features.ts checks the built chunks)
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
    // the declarations are built from src only: tsconfig.json also takes in the tests and the
    // configs, which import the repo's scripts/, and their declarations would be written there
    tsconfig: "tsconfig.build.json",
});
