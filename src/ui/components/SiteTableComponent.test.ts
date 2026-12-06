import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fromString as instantFromString } from "temporal-polyfill/fns/Instant";
import { UITrigger } from "../../types/ObserverEvents.js";
import { SiteTableComponent } from "./SiteTableComponent.js";
import type { SiteStateManager } from "../../db/SiteStateManager.js";
import {
    ConfigRegistry,
    setLocale,
    type EventBlueprints,
    type SeasonGeocode,
    type SeasonManifest,
    type SiteState,
} from "@ingress-shards/ingress-events-core";

const createMockRegistry = (): ConfigRegistry => {
    return new ConfigRegistry(
        {
            events: { ANOMALY: { label: "Anomaly" } },
            ornaments: {},
            shardMechanics: {},
            targetMechanics: {},
            linkScoringRules: {}
        } as unknown as EventBlueprints,
        {
            seasons: [
                {
                    id: "2026-cygnus",
                    year: 2026,
                    name: "Cygnus",
                    overviewUrl: "",
                    events: [
                        { eventType: "ANOMALY", startTime: "14:00", mechanics: {} }
                    ]
                }
            ]
        } as unknown as SeasonManifest,
        {
            seasons: [
                {
                    id: "2026-cygnus",
                    sites: [
                        {
                            id: "site-1",
                            name: "Site 1",
                            latE6: 0,
                            lngE6: 0,
                            eventType: "ANOMALY",
                            startTime: "2026-10-24T14:00:00Z[UTC]",
                            timeZone: "UTC",
                            countryCode: "GB"
                        },
                        {
                            id: "site-2",
                            name: "Site 2",
                            latE6: 0,
                            lngE6: 0,
                            eventType: "ANOMALY",
                            startTime: "2026-10-24T18:00:00Z[UTC]",
                            timeZone: "UTC",
                            countryCode: "GB"
                        },
                        {
                            id: "site-3",
                            name: "Site 3",
                            latE6: 0,
                            lngE6: 0,
                            eventType: "ANOMALY",
                            startTime: "2026-11-01T12:00:00Z[UTC]",
                            timeZone: "UTC",
                            countryCode: "GB"
                        }
                    ]
                }
            ]
        } as unknown as SeasonGeocode
    );
};

describe("SiteTableComponent.getDateOptionGroups", () => {
    it("deduplicates dates and builds correct option structure", () => {
        const registry = createMockRegistry();
        const groups = SiteTableComponent.getDateOptionGroups(registry, "en-GB");

        expect(groups).toHaveLength(1);
        expect(groups[0]?.label).toBe("2026: Cygnus");
        expect(groups[0]?.seasonId).toBe("2026-cygnus");

        // site-1 and site-2 share 2026-10-24, so exactly 2 dates should be present
        expect(groups[0]?.dates).toHaveLength(2);
        expect(groups[0]?.dates[0]?.value).toBe("2026-10-24");
        expect(groups[0]?.dates[1]?.value).toBe("2026-11-01");
    });

    it("formats dates according to en-GB locale", () => {
        const registry = createMockRegistry();
        const groups = SiteTableComponent.getDateOptionGroups(registry, "en-GB");

        expect(groups[0]?.dates[0]?.label).toBe("Sat 24 Oct");
        expect(groups[0]?.dates[1]?.label).toBe("Sun 1 Nov");
    });

    it("formats dates according to en-US locale", () => {
        const registry = createMockRegistry();
        const groups = SiteTableComponent.getDateOptionGroups(registry, "en-US");

        expect(groups[0]?.dates[0]?.label).toBe("Sat, Oct 24");
        expect(groups[0]?.dates[1]?.label).toBe("Sun, Nov 1");
    });

    it("formats dates according to de-DE locale", () => {
        const registry = createMockRegistry();
        const groups = SiteTableComponent.getDateOptionGroups(registry, "de-DE");

        expect(groups[0]?.dates[0]?.label).toBe("Sa., 24. Okt.");
        expect(groups[0]?.dates[1]?.label).toBe("So., 1. Nov.");
    });

    it("formats dates according to ja-JP locale", () => {
        const registry = createMockRegistry();
        const groups = SiteTableComponent.getDateOptionGroups(registry, "ja-JP");

        expect(["10月24日(土)", "10/24(土)"]).toContain(groups[0]?.dates[0]?.label);
        expect(["11月1日(日)", "11/1(日)"]).toContain(groups[0]?.dates[1]?.label);
    });

    it("defaults to runtime environment locale when locale argument is omitted", () => {
        const registry = createMockRegistry();
        const groups = SiteTableComponent.getDateOptionGroups(registry);

        expect(groups[0]?.dates).toHaveLength(2);
        expect(typeof groups[0]?.dates[0]?.label).toBe("string");
        expect(groups[0]?.dates[0]?.label.length).toBeGreaterThan(0);
    });
});

describe("SiteTableComponent.getSiteConfigsByDate", () => {
    it("groups site configs by plain date string", () => {
        const registry = createMockRegistry();
        const sites = registry.getAllSites();
        const grouped = SiteTableComponent.getSiteConfigsByDate(sites);

        expect(Object.keys(grouped)).toContain("2026-10-24");
        expect(Object.keys(grouped)).toContain("2026-11-01");
        expect(grouped["2026-10-24"]).toHaveLength(2);
        expect(grouped["2026-11-01"]).toHaveLength(1);
    });
});

const createShardStormRegistry = (): ConfigRegistry => {
    return new ConfigRegistry(
        {
            events: { STORM: { label: "Shard Storm" } },
            ornaments: {},
            shardMechanics: {
                "1w_420m_18j": {
                    waves: [{ startOffset: 0, endOffset: 420, quantity: 3 }],
                    waveActions: [
                        { action: "spawn", time: 0 },
                        { action: "jump", time: 169 },
                        { action: "despawn", time: 420 },
                    ],
                },
            },
            targetMechanics: {},
            linkScoringRules: {},
        } as unknown as EventBlueprints,
        {
            seasons: [
                {
                    id: "2026-cygnus",
                    year: 2026,
                    name: "Cygnus",
                    overviewUrl: "",
                    events: [
                        {
                            eventType: "STORM",
                            startTime: "14:00",
                            mechanics: { shards: { shardMechanics: "1w_420m_18j", scoring: {} } },
                        },
                    ],
                },
            ],
        } as unknown as SeasonManifest,
        {
            seasons: [
                {
                    id: "2026-cygnus",
                    sites: [
                        {
                            id: "2026-cygnus-perth",
                            name: "Perth, Australia",
                            latE6: -31959229,
                            lngE6: 115876362,
                            eventType: "STORM",
                            startTime: "2026-11-21T14:00:00[Australia/Perth]",
                            timeZone: "Australia/Perth",
                            countryCode: "AU",
                        },
                    ],
                },
            ],
        } as unknown as SeasonGeocode
    );
};

describe("SiteTableComponent.render status phases", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        setLocale("en-GB");
    });

    afterEach(() => {
        setLocale(undefined);
        vi.useRealTimers();
    });

    it("renders Active countdown to activeDurationMinutes end and Complete during stationary post-jump window", async () => {
        const registry = createShardStormRegistry();
        const perthState: SiteState = {
            metadata: {
                siteId: "2026-cygnus-perth",
                seasonId: "2026-cygnus",
                lastUpdated: 1795251000000,
            },
            telemetry: {
                portals: {
                    1: { title: "Portal 1", latE6: -31959229, lngE6: 115876362 },
                },
                shards: {
                    1: { history: [{ action: "spawn", moveTime: 1795240800000, portalId: 1 }] },
                    2: { history: [{ action: "spawn", moveTime: 1795240800000, portalId: 1 }] },
                    3: { history: [{ action: "spawn", moveTime: 1795240800000, portalId: 1 }] },
                },
            },
        };
        const stubDataManager = {
            get: vi.fn().mockResolvedValue(perthState),
        } as unknown as SiteStateManager;

        const component = new SiteTableComponent(stubDataManager, registry, vi.fn(), vi.fn());
        const sitesByDate = SiteTableComponent.getSiteConfigsByDate(registry.getAllSites());

        // 15:00 AWST (07:00 UTC): 1h 50m remaining until 16:50 AWST active end (not 21:00 despawn)
        vi.setSystemTime(instantFromString("2026-11-21T07:00:00Z").epochMilliseconds);
        const activeHtml = await component.render(sitesByDate, { selectedDate: "2026-11-21", openSites: {} });
        expect(activeHtml).toContain("phase-active");
        expect(activeHtml).toContain("Active · 1h 50m");
        expect(activeHtml).toContain('<span class="faction-enl">ENL: 0</span>');
        expect(activeHtml).toContain('<span class="faction-res">RES: 0</span>');
        expect(activeHtml).not.toContain('style="color:');

        // 17:09:58 AWST (09:09:58 UTC): stationary post-jump period before 21:00 despawn
        vi.setSystemTime(instantFromString("2026-11-21T09:09:58Z").epochMilliseconds);
        const completeHtml = await component.render(sitesByDate, { selectedDate: "2026-11-21", openSites: {} });
        expect(completeHtml).toContain("phase-complete");
        expect(completeHtml).toContain(">Complete<");
        expect(completeHtml).not.toContain("phase-active");
    });
});

describe("SiteTableComponent.bindEvents / unbindEvents", () => {
    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it("removes previous window listener when rebinding and on unbindEvents", () => {
        const addEventListener = vi.fn();
        const removeEventListener = vi.fn();
        vi.stubGlobal("window", { addEventListener, removeEventListener });

        const registry = createMockRegistry();
        const stubDataManager = { get: vi.fn() } as unknown as SiteStateManager;
        const component = new SiteTableComponent(stubDataManager, registry, vi.fn(), vi.fn());
        const $container = { on: vi.fn() } as unknown as JQuery;

        component.bindEvents($container);
        expect(addEventListener).toHaveBeenCalledTimes(1);
        const firstListener = addEventListener.mock.calls[0]?.[1];
        expect(addEventListener.mock.calls[0]?.[0]).toBe(UITrigger.UPDATE_SITE_STATUS);

        component.bindEvents($container);
        expect(removeEventListener).toHaveBeenCalledTimes(1);
        expect(removeEventListener).toHaveBeenCalledWith(UITrigger.UPDATE_SITE_STATUS, firstListener);
        expect(addEventListener).toHaveBeenCalledTimes(2);
        const secondListener = addEventListener.mock.calls[1]?.[1];

        component.unbindEvents();
        expect(removeEventListener).toHaveBeenCalledTimes(2);
        expect(removeEventListener).toHaveBeenLastCalledWith(UITrigger.UPDATE_SITE_STATUS, secondListener);
    });
});

