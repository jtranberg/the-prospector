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

  it("sets the membership property before activity and updates it across login, refresh and logout", () => {
    const commands = () => (browser.dataLayer || []).map(entry => Array.from(entry));
    const properties = () => commands().filter(entry => entry[0] === "set" && entry[1] === "user_properties").map(entry => entry[2]);
    const lastEvent = () => commands().filter(entry => entry[0] === "event").at(-1);
    analytics.initializeAnalytics();
    analytics.saveConsent("accepted");
    expect(properties()).toEqual([{ membership_type: "visitor" }]);
    analytics.trackEvent("page_view");
    expect(lastEvent()[2].membership_at_event).toBe("visitor");

    storage.set(tokenKey, "member");
    for (const [index, category] of ["ambassador", "trial", "paid", "free", "unverified"].entries()) {
      analytics.setAnalyticsAccount("member", {
        platformRole: "USER", analyticsMembershipType: category, name: "PRIVATE", email: "private@example.com",
      });
      analytics.trackEvent("player_search", { context: String(index), membership_at_event: "spoofed" });
      expect(properties().at(-1)).toEqual({ membership_type: category });
      expect(lastEvent()[2].membership_at_event).toBe(category);
    }

    storage.delete(tokenKey);
    analytics.setAnalyticsAccount(null, null);
    analytics.trackEvent("page_view", { context: "logout" });
    expect(properties().at(-1)).toEqual({ membership_type: "visitor" });
    expect(lastEvent()[2].membership_at_event).toBe("visitor");
    expect(JSON.stringify(commands())).not.toMatch(/PRIVATE|private@example.com|spoofed/);

    analytics.saveConsent("rejected");
    const before = commands().length;
    storage.set(tokenKey, "member");
    analytics.setAnalyticsAccount("member", { platformRole: "USER", analyticsMembershipType: "ambassador" });
    analytics.trackEvent("player_search");
    expect(commands()).toHaveLength(before);
  });

  it("uses an unverified category for older or malformed API responses and never labels admins", () => {
    analytics.initializeAnalytics();
    analytics.saveConsent("accepted");
    storage.set(tokenKey, "member");
    analytics.setAnalyticsAccount("member", { platformRole: "USER", analyticsMembershipType: "arbitrary" });
    const props = () => browser.dataLayer.map(entry => Array.from(entry)).filter(entry => entry[1] === "user_properties");
    expect(props().at(-1)[2]).toEqual({ membership_type: "unverified" });
    storage.set(tokenKey, "admin");
    const count = props().length;
    analytics.setAnalyticsAccount("admin", { platformRole: "ADMIN", analyticsMembershipType: "ambassador" });
    expect(props()).toHaveLength(count);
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
