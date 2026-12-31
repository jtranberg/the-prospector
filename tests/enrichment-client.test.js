import { afterEach, beforeEach, expect, it, vi } from "vitest";

const f = vi.hoisted(() => ({ totals: vi.fn(), previews: vi.fn() }));
vi.mock("../src/lib/dashboardSession.js", () => ({ invalidateDashboardTotals: f.totals }));
vi.mock("../src/lib/returnPreview.js", () => ({ invalidatePlayerPreviews: f.previews }));
import { enrichProspectById } from "../src/lib/liveProspects.js";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => vi.unstubAllGlobals());

it("uses the existing protected endpoint and invalidates caches only after success", async () => {
  const payload = { success: true, prospect: { eliteId: "123", enriched: true } };
  fetch.mockResolvedValue({ ok: true, json: async () => payload });
  expect(await enrichProspectById("123", "token")).toEqual(payload);
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/api/prospects/enrich/123"), {
    method: "POST", headers: { Authorization: "Bearer token" },
  });
  expect(f.totals).toHaveBeenCalledTimes(1);
  expect(f.previews).toHaveBeenCalledTimes(1);
});

it("includes a valid cooldown retry time in the user-facing error without reporting success", async () => {
  const retryAfter = "2027-01-01T12:00:00Z";
  fetch.mockResolvedValue({ ok: false, status: 429, json: async () => ({ error: "Player was recently enriched.", retryAfter }) });
  await expect(enrichProspectById("123", "token")).rejects.toMatchObject({
    status: 429, message: expect.stringContaining("Next available: " + new Date(retryAfter).toLocaleString()),
  });
  expect(f.totals).not.toHaveBeenCalled();
  expect(f.previews).not.toHaveBeenCalled();
});

it("does not make an unauthorized request if a token is missing", async () => {
  await expect(enrichProspectById("123", null)).rejects.toThrow("Sign in");
  expect(fetch).not.toHaveBeenCalled();
});
