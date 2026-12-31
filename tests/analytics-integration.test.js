import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => ({ optInCapturing: vi.fn(), optOutCapturing: vi.fn() }));
vi.mock("@heycatch/sdk", () => ({ analytics: sdk }));

const GA_DISABLED = "ga-disable-G-0SH1F8KHRR";
const tokenKey = "prospector-auth-token";
let storage, browser, append, analytics;

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.stubEnv("PROD", true);
  storage = new Map();
  browser = new EventTarget();
  browser.location = { hostname: "unitedsportsprospects.com", origin: "https://unitedsportsprospects.com" };
  append = vi.fn();
  vi.stubGlobal("window", browser);
  vi.stubGlobal("localStorage", {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  });
  vi.stubGlobal("document", { createElement: () => ({}), head: { appendChild: append } });
  vi.stubGlobal("fetch", vi.fn(async () => ({})));
  analytics = await import("../src/lib/analytics.js");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("analytics exclusion and user-facing conversion tracking", () => {
  it("does not load GA while an administrator's saved login is unresolved or verified", () => {
    storage.set(tokenKey, "admin");
    analytics.saveConsent("accepted");
    analytics.initializeAnalytics();
    expect(browser[GA_DISABLED]).toBe(true);
    expect(append).not.toHaveBeenCalled();
    analytics.setAnalyticsAccount("admin", { platformRole: "ADMIN" });
    analytics.trackEvent("player_search");
    expect(append).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
    expect(sdk.optInCapturing).not.toHaveBeenCalled();
  });

  it("keeps anonymous page views and member sign-ups, then stops on admin login or consent withdrawal", () => {
    analytics.initializeAnalytics();
    expect(append).not.toHaveBeenCalled();
    analytics.saveConsent("accepted");
    analytics.trackEvent("page_view", { page_path: "/" });
    expect(append).toHaveBeenCalledTimes(1);
    expect(browser[GA_DISABLED]).toBe(false);
    const events = () => browser.dataLayer.map(entry => Array.from(entry)).filter(entry => entry[0] === "event");
    expect(events().map(entry => entry[1])).toEqual(["page_view"]);

    storage.set(tokenKey, "member");
    analytics.setAnalyticsAccount("member", { platformRole: "USER", plan: "founder" });
    analytics.trackEvent("sign_up", { account_type: "player" });
    expect(events().at(-1)).toEqual(["event", "sign_up", expect.objectContaining({ method: "email", account_type: "player" })]);
    analytics.trackEvent("player_search");
    expect(fetch).toHaveBeenCalledTimes(1);

    storage.set(tokenKey, "admin");
    analytics.setAnalyticsAccount("admin", { platformRole: "ADMIN" });
    const count = events().length;
    analytics.trackEvent("player_enriched");
    expect(events()).toHaveLength(count);
    expect(browser[GA_DISABLED]).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);
    analytics.saveConsent("rejected");
    storage.delete(tokenKey);
    analytics.setAnalyticsAccount(null, null);
    expect(browser[GA_DISABLED]).toBe(true);
  });

  it("never starts GA or sends activity for development builds", () => {
    vi.stubEnv("PROD", false);
    analytics.saveConsent("accepted");
    analytics.initializeAnalytics();
    storage.set(tokenKey, "member");
    analytics.setAnalyticsAccount("member", { platformRole: "USER" });
    analytics.trackEvent("sign_up", { account_type: "player" });
    expect(browser[GA_DISABLED]).toBe(true);
    expect(append).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
    expect(sdk.optInCapturing).not.toHaveBeenCalled();
  });
});
