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

const createObservedWave = (windowCount: number) => ({
    shardJumpWindows: Array.from({ length: windowCount }, (_, index) => ({
        windowNumber: index + 1,
        scheduledStart: 1795240800000 + index * 300000,
        actualEnd: 1795240860000 + index * 300000,
        actionCount: 1,
    })),
});

const renderPerthState = async (siteState: SiteState, isoTime = "2026-11-21T09:09:58Z"): Promise<string> => {
    const registry = createShardStormRegistry();
    const stubDataManager = {
        get: vi.fn().mockResolvedValue(siteState),
    } as unknown as SiteStateManager;
    const component = new SiteTableComponent(stubDataManager, registry, vi.fn(), vi.fn());
    const sitesByDate = SiteTableComponent.getSiteConfigsByDate(registry.getAllSites());

    vi.setSystemTime(instantFromString(isoTime).epochMilliseconds);
    return component.render(sitesByDate, { selectedDate: "2026-11-21", openSites: {} });
};

const baseMetadata = {
    siteId: "2026-cygnus-perth",
    seasonId: "2026-cygnus",
    lastUpdated: 1795251000000,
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
        expect(activeHtml).toContain('<span class="site-summary-block"></span>');
        expect(activeHtml).not.toContain('style="color:');

        // 17:09:58 AWST (09:09:58 UTC): stationary post-jump period before 21:00 despawn
        vi.setSystemTime(instantFromString("2026-11-21T09:09:58Z").epochMilliseconds);
        const completeHtml = await component.render(sitesByDate, { selectedDate: "2026-11-21", openSites: {} });
        expect(completeHtml).toContain("phase-complete");
        expect(completeHtml).toContain(">Complete<");
        expect(completeHtml).toContain('<span class="site-summary-block"></span>');
        expect(completeHtml).not.toContain("phase-active");
    });

    it("prefers scores.season over scores.raw and renders Season Points table row", async () => {
        const html = await renderPerthState({
            metadata: baseMetadata,
            analysis: {
                scores: {
                    raw: { ENL: 12, RES: 8 },
                    season: { ENL: 60.5, RES: 39.5 },
                },
                waves: {
                    1: {
                        ...createObservedWave(1),
                        points: { total: { ENL: 12, RES: 8 }, jumps: { ENL: 12, RES: 8 } },
                    },
                },
            },
        });

        expect(html).toContain('<span class="faction-enl">ENL: 60.5</span> / <span class="faction-res">RES: 39.5</span>');
        expect(html).not.toContain("ENL: 12");
        expect(html).toContain("Season Points");
    });

    it("renders scores.raw including observed 0-0 and optional MAC with Score table row", async () => {
        const zeroHtml = await renderPerthState({
            metadata: baseMetadata,
            analysis: {
                scores: {
                    raw: { ENL: 0, RES: 0 },
                },
                waves: {
                    1: {
                        ...createObservedWave(1),
                        points: { total: { ENL: 0, RES: 0 }, jumps: { ENL: 0, RES: 0 } },
                    },
                },
            },
        });

        expect(zeroHtml).toContain('<span class="faction-enl">ENL: 0</span> / <span class="faction-res">RES: 0</span>');
        expect(zeroHtml).toContain(">Score<");

        const machinaHtml = await renderPerthState({
            metadata: baseMetadata,
            analysis: {
                scores: {
                    raw: { ENL: 4, RES: 2, MAC: 1 },
                },
                waves: {
                    1: {
                        ...createObservedWave(1),
                        points: { total: { ENL: 4, RES: 2, MAC: 1 }, jumps: { ENL: 4, RES: 2, MAC: 1 } },
                    },
                },
            },
        });

        expect(machinaHtml).toContain(
            '<span class="faction-enl">ENL: 4</span> / <span class="faction-res">RES: 2</span> / <span class="faction-mac">MAC: 1</span>',
        );
        expect(machinaHtml).toContain(">Score<");
    });

    it("renders unscored Jumps summary with MAC and dispatches to SiteJumpsTable", async () => {
        const registry = new ConfigRegistry(
            {
                events: { ANOMALY: { label: "Anomaly" } },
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
                        id: "2024-erasedmem",
                        year: 2024,
                        name: "Erased Memories",
                        overviewUrl: "",
                        events: [
                            {
                                eventType: "ANOMALY",
                                startTime: "14:00",
                                mechanics: { shards: { shardMechanics: "1w_420m_18j" } },
                            },
                        ],
                    },
                ],
            } as unknown as SeasonManifest,
            {
                seasons: [
                    {
                        id: "2024-erasedmem",
                        sites: [
                            {
                                id: "2024-erasedmem-test",
                                name: "Test Site",
                                latE6: 0,
                                lngE6: 0,
                                eventType: "ANOMALY",
                                startTime: "2024-11-21T14:00:00Z[UTC]",
                                timeZone: "UTC",
                                countryCode: "GB",
                            },
                        ],
                    },
                ],
            } as unknown as SeasonGeocode,
        );

        const stubDataManager = {
            get: vi.fn().mockResolvedValue({
                metadata: { siteId: "2024-erasedmem-test", seasonId: "2024-erasedmem", lastUpdated: 1000 },
                analysis: {
                    statistics: {
                        telemetry: {
                            shards: { moving: 3, nonMoving: 0 },
                            links: 5,
                            paths: 5,
                            jumps: { ENL: 5, RES: 3, MAC: 2 },
                            targets: 0,
                        },
                    },
                    waves: {
                        1: {
                            ...createObservedWave(1),
                            statistics: {
                                telemetry: {
                                    shards: { moving: 3, nonMoving: 0 },
                                    links: 5,
                                    paths: 5,
                                    jumps: { ENL: 5, RES: 3, MAC: 2 },
                                    targets: 0,
                                },
                            },
                        },
                    },
                },
            } satisfies SiteState),
        } as unknown as SiteStateManager;

        const component = new SiteTableComponent(stubDataManager, registry, vi.fn(), vi.fn());
        const sitesByDate = SiteTableComponent.getSiteConfigsByDate(registry.getAllSites());

        vi.setSystemTime(instantFromString("2024-11-21T20:00:00Z").epochMilliseconds);
        const html = await component.render(sitesByDate, { selectedDate: "2024-11-21", openSites: {} });

        expect(html).toContain(
            'Jumps: <span class="faction-enl">ENL: 5</span> / <span class="faction-res">RES: 3</span> / <span class="faction-mac">MAC: 2</span>',
        );
        expect(html).toContain("Total Jumps");
        expect(html).toContain('data-tooltip-type="jumps"');
    });

    it("renders Jumps: ENL: 0 / RES: 0 for unscored site with observed jump windows and 0 jumps", async () => {
        const html = await renderPerthState({
            metadata: baseMetadata,
            analysis: {
                waves: {
                    1: createObservedWave(1),
                },
            },
        });

        expect(html).toContain(
            'Jumps: <span class="faction-enl">ENL: 0</span> / <span class="faction-res">RES: 0</span>',
        );
    });

    it("keeps site summary block empty when analysis exists with no jump windows or scores", async () => {
        const html = await renderPerthState({
            metadata: baseMetadata,
            analysis: {
                waves: {
                    1: { shardJumpWindows: [] },
                },
            },
        });

        expect(html).toContain('<span class="site-summary-block"></span>');
    });

    it("keeps score summary block empty during Scheduled phase", async () => {
        const html = await renderPerthState(
            {
                metadata: baseMetadata,
                analysis: {
                    scores: {
                        raw: { ENL: 5, RES: 5 },
                    },
                    waves: {
                        1: {
                            ...createObservedWave(1),
                            points: { total: { ENL: 5, RES: 5 }, jumps: { ENL: 5, RES: 5 } },
                        },
                    },
                },
            },
            "2026-11-20T07:00:00Z",
        );

        expect(html).toContain("phase-scheduled");
        expect(html).toContain('<span class="site-summary-block"></span>');
        expect(html).not.toContain("ENL: 5");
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

