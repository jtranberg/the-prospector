import { useContext, useEffect, useRef, useState } from "react";
import { AuthContext } from "../context/authContextObject";
import { API_BASE_URL } from "../lib/apiConfig";
import "./ProspectNetworkPanel.css";

const BASE = API_BASE_URL || "http://localhost:5050";

export default function ProspectNetworkPanel({ athleteId }) {
  const auth = useContext(AuthContext);
  const token = auth?.token;
  const owner = auth?.user?.id ?? auth?.user?._id;
  const id = String(athleteId ?? "");
  const eligibleRequest = Boolean(owner && token && /^\d{1,20}$/.test(id));
  const key = eligibleRequest ? `${owner}:${id}` : null;
  const [state, setState] = useState(null);
  const mutation = useRef(null);

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await fetch(`${BASE}/api/network/athletes/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) {
          if (!controller.signal.aborted) {
            setState({ key, hidden: [401, 403, 404].includes(response.status), unavailable: true });
          }
          return;
        }
        const data = await response.json();
        if (!controller.signal.aborted) setState({ key, data, busy: false });
      } catch {
        if (!controller.signal.aborted) setState({ key, unavailable: true });
      }
    };
    load();
    return () => {
      controller.abort();
      mutation.current?.abort();
      mutation.current = null;
    };
  }, [key, token, id]);

  const current = state?.key === key ? state : null;
  if (!key || current?.hidden || !current) return null;
  if (current.unavailable) {
    return <section className="prospector-network-panel"><h3>Prospector Network</h3><p>Network temporarily unavailable.</p></section>;
  }
  const data = current.data;
  if (!data?.reach) return null;

  async function toggleFollow() {
    if (mutation.current || current.busy) return;
    const controller = new AbortController();
    mutation.current = controller;
    setState({ key, data, busy: true });
    try {
      const response = await fetch(`${BASE}/api/network/athletes/${id}/follow`, {
        method: data.following ? "DELETE" : "PUT",
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      });
      if (!response.ok) {
        if (!controller.signal.aborted && [401, 403, 404].includes(response.status)) {
          setState({ key, hidden: true });
          return;
        }
        throw new Error("Network request failed");
      }
      const updated = await response.json();
      if (!controller.signal.aborted) {
        setState(updated.reach ? { key, data: updated, busy: false } : { key, hidden: true });
      }
    } catch {
      if (!controller.signal.aborted) setState({ key, data, busy: false, error: "Could not update follow. Try again." });
    } finally {
      if (mutation.current === controller) mutation.current = null;
    }
  }

  const { reach } = data;
  const countLabel = Number.isSafeInteger(reach.count) ? reach.count.toLocaleString() : reach.display;
  return (
    <section className="prospector-network-panel" aria-label="Prospector Network">
      <div className="network-panel-header">
        <div>
          <h3>Prospector Network</h3>
          <p>Community reach</p>
        </div>
        <span className="network-milestone">{reach.milestone}</span>
      </div>
      <div className="network-reach-row">
        <div className="network-reach-count">
          <strong>{countLabel}</strong>
          <span>Member followers</span>
        </div>
        <button
          type="button" className="network-follow-button"
          aria-pressed={data.following} disabled={current.busy}
          onClick={toggleFollow}
        >
          {current.busy ? "Updating…" : data.following ? "✓ Following · Unfollow" : "+ Follow player"}
        </button>
      </div>
      {reach.next != null && (
        <div className="network-milestone-progress">
          <span>Next milestone · {reach.next.toLocaleString()} followers</span>
          {Number.isFinite(reach.progress) && (
            <progress value={reach.progress} max={100} aria-label="Progress toward next network milestone"/>
          )}
        </div>
      )}
      {current.error && <p role="alert">{current.error}</p>}
      <p className="network-footnote">Separate from athletic performance. Follower identities are private; small counts are grouped.</p>
    </section>
  );
}
