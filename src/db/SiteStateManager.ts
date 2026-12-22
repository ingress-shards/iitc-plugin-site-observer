import type { SiteState, SiteStateAnalyser } from "@ingress-shards/ingress-events-core";
import { getDatabase, ACTIVE_STORES } from "./DataBaseManager";

/**
 * Manages site state data stored locally in IndexedDB.
 * Persists only `metadata` + `telemetry` and derives/caches `analysis` in memory.
 */
export class SiteStateManager {
    private readonly STORE_NAME = ACTIVE_STORES.SITE_STATE;
    private readonly cache = new Map<string, SiteState>();

    constructor(private readonly analyser: SiteStateAnalyser) {}

    /**
     * Store site state telemetry in IndexedDB (stripping derived `analysis`) and update the in-memory cache.
     */
    public async store(data: SiteState): Promise<void> {
        const persistedState: SiteState = {
            metadata: data.metadata,
            telemetry: data.telemetry,
        };
        try {
            const database = await getDatabase();
            await database.put(this.STORE_NAME, persistedState, data.metadata.siteId);
            if (data.analysis !== undefined || !data.telemetry) {
                this.cache.set(data.metadata.siteId, data);
            } else {
                this.cache.delete(data.metadata.siteId);
            }
        } catch (error) {
            console.error(`[Site Observer: SiteStateManager] Failed to store site ${data.metadata.siteId}:`, error);
            throw error;
        }
    }

    /**
     * Retrieve site state data for a specific site, deriving and caching `analysis` on cache miss.
     */
    public async get(siteId: string): Promise<SiteState | undefined> {
        const cached = this.cache.get(siteId);
        if (cached) return cached;

        let state: SiteState | undefined;
        try {
            const database = await getDatabase();
            state = await database.get(this.STORE_NAME, siteId);
        } catch (error) {
            console.error(`[Site Observer: SiteStateManager] Failed to get site ${siteId}:`, error);
            throw error;
        }
        if (!state) return undefined;

        if (state.telemetry) {
            try {
                const analysedState: SiteState = {
                    metadata: state.metadata,
                    telemetry: state.telemetry,
                    analysis: this.analyser.analyse(state),
                };
                this.cache.set(siteId, analysedState);
                return analysedState;
            } catch (error) {
                console.error(`[Site Observer: SiteStateManager] Failed to analyse site ${siteId}:`, error);
                return state;
            }
        }

        this.cache.set(siteId, state);
        return state;
    }

    /**
     * Clear all site states from IndexedDB and the in-memory cache.
     */
    public async clearAll(): Promise<void> {
        try {
            const database = await getDatabase();
            await database.clear(this.STORE_NAME);
            this.cache.clear();
        } catch (error) {
            console.error("[Site Observer: SiteStateManager] Failed to clear all sites:", error);
            throw error;
        }
    }

    /**
     * Delete data for a specific site from IndexedDB and the in-memory cache.
     */
    public async delete(siteId: string): Promise<void> {
        try {
            const database = await getDatabase();
            await database.delete(this.STORE_NAME, siteId);
            this.cache.delete(siteId);
        } catch (error) {
            console.error(`[Site Observer: SiteStateManager] Failed to delete site ${siteId}:`, error);
            throw error;
        }
    }
}
