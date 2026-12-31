import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fixtures = vi.hoisted(() => ({
  auth: { user: { id: "user", platformRole: "ADMIN" }, token: "auth-token" },
  player: { eliteId: "123", name: "Test Player" },
  states: [],
  setters: [],
  index: 0,
  ref: { current: false },
  enrich: vi.fn(),
  event: vi.fn(),
}));

vi.mock("react", async importOriginal => ({
  ...(await importOriginal()),
  useState: () => {
    const index = fixtures.index++;
    return [fixtures.states[index], fixtures.setters[index]];
  },
  useEffect: () => {},
  useRef: () => fixtures.ref,
}));
vi.mock("react-router-dom", () => ({ Link: () => null, useParams: () => ({ eliteId: "123" }) }));
vi.mock("../src/components/ProspectCard", () => ({ default: () => null }));
vi.mock("../src/hooks/useAuth", () => ({ useAuth: () => fixtures.auth }));
vi.mock("../src/lib/liveProspects", () => ({ loadProspectById: vi.fn(), enrichProspectById: fixtures.enrich }));
vi.mock("../src/lib/analytics", () => ({ trackEvent: fixtures.event }));

import ProfilePage from "../src/pages/ProspectProfilePage.jsx";
import ProspectCard from "../src/components/ProspectCard";

function findCard(node) {
  if (!node) return null;
  if (Array.isArray(node)) return node.map(findCard).find(Boolean);
  if (node.type === ProspectCard) return node;
  return findCard(node.props?.children);
}
function renderCard() {
  fixtures.index = 0;
  const wrapper = ProfilePage();
  return findCard(wrapper.type(wrapper.props));
}

beforeEach(() => {
  vi.clearAllMocks();
  fixtures.auth = { user: { id: "user", platformRole: "ADMIN" }, token: "auth-token" };
  fixtures.player = { eliteId: "123", name: "Test Player" };
  fixtures.states = [fixtures.player, false, "", false, "", ""];
  fixtures.setters = fixtures.states.map(() => vi.fn());
  fixtures.ref.current = false;
});
afterEach(() => vi.clearAllMocks());

describe("database player profile enrichment", () => {
  it("connects the actual card to the authenticated mutation and replaces it with the saved profile", async () => {
    const updated = { ...fixtures.player, enriched: true };
    fixtures.enrich.mockResolvedValue({ prospect: updated });
    const card = renderCard();
    expect(card.props.onEnrich).toBeTypeOf("function");
    await card.props.onEnrich();
    expect(fixtures.enrich).toHaveBeenCalledWith("123", "auth-token");
    expect(fixtures.setters[0]).toHaveBeenCalledWith(updated);
    expect(fixtures.setters[3]).toHaveBeenNthCalledWith(1, true);
    expect(fixtures.setters[3]).toHaveBeenLastCalledWith(false);
    expect(fixtures.setters[5]).toHaveBeenCalledWith("Official record preserved.");
    expect(fixtures.event).toHaveBeenCalledWith("player_enriched");
  });

  it("surfaces failures without replacing the existing profile or sending a success event", async () => {
    fixtures.enrich.mockRejectedValue(new Error("Player was recently enriched."));
    await renderCard().props.onEnrich();
    expect(fixtures.setters[4]).toHaveBeenCalledWith("Player was recently enriched.");
    expect(fixtures.setters[0]).not.toHaveBeenCalled();
    expect(fixtures.event).not.toHaveBeenCalled();
    expect(fixtures.setters[3]).toHaveBeenLastCalledWith(false);
  });

  it("blocks duplicate clicks while awaiting the API", async () => {
    let finish;
    fixtures.enrich.mockReturnValue(new Promise(resolve => { finish = resolve; }));
    const click = renderCard().props.onEnrich;
    const pending = click();
    await click();
    expect(fixtures.enrich).toHaveBeenCalledTimes(1);
    finish({ prospect: fixtures.player });
    await pending;
  });

  it("does not enable submitted records, missing IDs, unauthenticated users or uncertified media", () => {
    for (const player of [{ eliteId: "PLAYER-123" }, { eliteId: "123", profileVisibility: "private" }]) {
      fixtures.states[0] = player;
      expect(renderCard().props.onEnrich).toBeUndefined();
    }
    fixtures.states[0] = fixtures.player;
    fixtures.auth = { user: { workspaceType: "MEDIA", platformRole: "USER" }, token: "auth-token" };
    expect(renderCard().props.onEnrich).toBeUndefined();
    fixtures.auth.user.mediaCertId = "certified";
    expect(renderCard().props.onEnrich).toBeTypeOf("function");
    fixtures.auth.token = null;
    expect(renderCard().props.onEnrich).toBeUndefined();
  });
});
