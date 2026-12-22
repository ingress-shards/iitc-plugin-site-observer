import { describe, it, expect, vi, beforeEach } from "vitest";
import type { SiteAnalysis, SiteState, SiteStateAnalyser } from "@ingress-shards/ingress-events-core";
import { ACTIVE_STORES } from "./DataBaseManager";
import { SiteStateManager } from "./SiteStateManager";

const mockDatabase = {
    get: vi.fn(),
    put: vi.fn(),
    clear: vi.fn(),
    delete: vi.fn(),
};

vi.mock("./DataBaseManager", async (importOriginal) => {
    const actual = await importOriginal<typeof import("./DataBaseManager")>();
    return {
        ...actual,
        getDatabase: vi.fn(() => Promise.resolve(mockDatabase)),
    };
});

describe("SiteStateManager", () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it("derives analysis in memory on cache miss without writing back to IndexedDB and serves cached reads", async () => {
        const storedState: SiteState = {
            metadata: { siteId: "site-alpha", seasonId: "2026-test", lastUpdated: 1000 },
            telemetry: {
                portals: {
                    1: { title: "Portal A", latE6: 10000000, lngE6: 20000000 },
                },
            },
        };
        const freshAnalysis: SiteAnalysis = { waves: {} };
        const analyse = vi.fn().mockReturnValue(freshAnalysis);
        const manager = new SiteStateManager({ analyse } as unknown as SiteStateAnalyser);
        mockDatabase.get.mockResolvedValue(storedState);

        const firstResult = await manager.get("site-alpha");
        const secondResult = await manager.get("site-alpha");

        expect(mockDatabase.get).toHaveBeenCalledTimes(1);
        expect(analyse).toHaveBeenCalledTimes(1);
        expect(analyse).toHaveBeenCalledWith(storedState);
        expect(mockDatabase.put).not.toHaveBeenCalled();
        expect(firstResult).toEqual({ ...storedState, analysis: freshAnalysis });
        expect(secondResult).toBe(firstResult);
    });

    it("skips analysis when telemetry is absent", async () => {
        const analyse = vi.fn();
        const manager = new SiteStateManager({ analyse } as unknown as SiteStateAnalyser);
        const metadataOnlyState: SiteState = {
            metadata: { siteId: "site-empty", seasonId: "2026-test", lastUpdated: 3000 },
        };
        mockDatabase.get.mockResolvedValueOnce(metadataOnlyState);

        expect(await manager.get("site-empty")).toBe(metadataOnlyState);
        expect(analyse).not.toHaveBeenCalled();
        expect(mockDatabase.put).not.toHaveBeenCalled();
    });

    it("strips analysis when storing to IndexedDB while caching the full state in memory", async () => {
        const analyse = vi.fn();
        const manager = new SiteStateManager({ analyse } as unknown as SiteStateAnalyser);
        const fullState: SiteState = {
            metadata: { siteId: "site-beta", seasonId: "2026-test", lastUpdated: 2000 },
            telemetry: { portals: {} },
            analysis: { waves: {} },
        };

        await manager.store(fullState);
        const readBack = await manager.get("site-beta");

        expect(fullState.analysis).toEqual({ waves: {} });
        expect(mockDatabase.put).toHaveBeenCalledWith(
            ACTIVE_STORES.SITE_STATE,
            { metadata: fullState.metadata, telemetry: fullState.telemetry },
            "site-beta",
        );
        expect(mockDatabase.get).not.toHaveBeenCalled();
        expect(analyse).not.toHaveBeenCalled();
        expect(readBack).toBe(fullState);
    });

    it("evicts cached entry when storing telemetry without analysis so get derives analysis", async () => {
        const previousState: SiteState = {
            metadata: { siteId: "site-unanalysed", seasonId: "2026-test", lastUpdated: 1000 },
            telemetry: { portals: {} },
            analysis: { waves: {} },
        };
        const incomingTelemetryOnly: SiteState = {
            metadata: { siteId: "site-unanalysed", seasonId: "2026-test", lastUpdated: 2000 },
            telemetry: {
                portals: {
                    1: { title: "Portal A", latE6: 10000000, lngE6: 20000000 },
                },
            },
        };
        const derivedAnalysis: SiteAnalysis = { waves: {} };
        const analyse = vi.fn().mockReturnValue(derivedAnalysis);
        const manager = new SiteStateManager({ analyse } as unknown as SiteStateAnalyser);
        mockDatabase.get.mockResolvedValueOnce(incomingTelemetryOnly);

        await manager.store(previousState);
        await manager.store(incomingTelemetryOnly);
        const result = await manager.get("site-unanalysed");

        expect(mockDatabase.get).toHaveBeenCalledTimes(1);
        expect(analyse).toHaveBeenCalledTimes(1);
        expect(analyse).toHaveBeenCalledWith(incomingTelemetryOnly);
        expect(result).toEqual({ ...incomingTelemetryOnly, analysis: derivedAnalysis });
    });

    it("invalidates cached entries on delete and clearAll", async () => {
        const storedState: SiteState = {
            metadata: { siteId: "site-gamma", seasonId: "2026-test", lastUpdated: 4000 },
            telemetry: { portals: {} },
        };
        const analyse = vi.fn().mockReturnValue({ waves: {} } satisfies SiteAnalysis);
        const manager = new SiteStateManager({ analyse } as unknown as SiteStateAnalyser);
        mockDatabase.get.mockResolvedValue(storedState);

        await manager.get("site-gamma");
        await manager.delete("site-gamma");
        await manager.get("site-gamma");
        expect(mockDatabase.delete).toHaveBeenCalledWith(ACTIVE_STORES.SITE_STATE, "site-gamma");
        expect(mockDatabase.get).toHaveBeenCalledTimes(2);

        await manager.clearAll();
        await manager.get("site-gamma");
        expect(mockDatabase.clear).toHaveBeenCalledWith(ACTIVE_STORES.SITE_STATE);
        expect(mockDatabase.get).toHaveBeenCalledTimes(3);
    });

    it("logs contextual errors and rethrows on IndexedDB failures", async () => {
        const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
        const manager = new SiteStateManager({ analyse: vi.fn() } as unknown as SiteStateAnalyser);
        const databaseError = new Error("IDB unavailable");
        const sampleState: SiteState = {
            metadata: { siteId: "site-err", seasonId: "2026-test", lastUpdated: 5000 },
            telemetry: { portals: {} },
        };

        mockDatabase.put.mockRejectedValueOnce(databaseError);
        await expect(manager.store(sampleState)).rejects.toThrow(databaseError);
        expect(consoleErrorSpy).toHaveBeenCalledWith(
            "[Site Observer: SiteStateManager] Failed to store site site-err:",
            databaseError,
        );

        mockDatabase.get.mockRejectedValueOnce(databaseError);
        await expect(manager.get("site-err")).rejects.toThrow(databaseError);
        expect(consoleErrorSpy).toHaveBeenCalledWith(
            "[Site Observer: SiteStateManager] Failed to get site site-err:",
            databaseError,
        );

        mockDatabase.delete.mockRejectedValueOnce(databaseError);
        await expect(manager.delete("site-err")).rejects.toThrow(databaseError);
        expect(consoleErrorSpy).toHaveBeenCalledWith(
            "[Site Observer: SiteStateManager] Failed to delete site site-err:",
            databaseError,
        );

        mockDatabase.clear.mockRejectedValueOnce(databaseError);
        await expect(manager.clearAll()).rejects.toThrow(databaseError);
        expect(consoleErrorSpy).toHaveBeenCalledWith(
            "[Site Observer: SiteStateManager] Failed to clear all sites:",
            databaseError,
        );

        consoleErrorSpy.mockRestore();
    });

    it("logs error, returns unanalysed state, and does not cache when analyse throws", async () => {
        const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
        const storedState: SiteState = {
            metadata: { siteId: "site-throw", seasonId: "2026-test", lastUpdated: 6000 },
            telemetry: { portals: {} },
        };
        const analyseError = new Error("analysis failure");
        const analyse = vi.fn().mockImplementation(() => {
            throw analyseError;
        });
        const manager = new SiteStateManager({ analyse } as unknown as SiteStateAnalyser);
        mockDatabase.get.mockResolvedValue(storedState);

        const firstResult = await manager.get("site-throw");
        const secondResult = await manager.get("site-throw");

        expect(firstResult).toBe(storedState);
        expect(secondResult).toBe(storedState);
        expect(mockDatabase.get).toHaveBeenCalledTimes(2);
        expect(analyse).toHaveBeenCalledTimes(2);
        expect(consoleErrorSpy).toHaveBeenCalledWith(
            "[Site Observer: SiteStateManager] Failed to analyse site site-throw:",
            analyseError,
        );

        consoleErrorSpy.mockRestore();
    });
});
