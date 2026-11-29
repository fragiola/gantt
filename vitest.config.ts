import { defineConfig } from "vitest/config";

/**
 * The host zones the core's suite runs under, each with the same expectations (D4): the core
 * never reads the host's zone, so every result is the same under each.
 */
const HOST_TIME_ZONES = [
    "UTC",
    "America/Sao_Paulo",
    "America/New_York",
    "Europe/London",
    "Australia/Lord_Howe",
    "Pacific/Apia",
] as const;

export default defineConfig({
    test: {
        // the packages, the apps, the examples and the site (the repository's script tests). The
        // core runs once per forced host zone.
        projects: [
            "packages/*",
            "!packages/core",
            ...HOST_TIME_ZONES.map((timeZone) => ({
                extends: "./packages/core/vitest.config.ts",
                root: "packages/core",
                test: { name: `core (TZ=${timeZone})`, env: { TZ: timeZone } },
            })),
            "apps/*",
            "examples/*",
            "site",
        ],
    },
});
