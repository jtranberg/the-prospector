import { useEffect, useState } from "react";

export default function GuardianClaimForm({ apiUrl, token, selectedPlayer }) {
  const [claims, setClaims] = useState([]);
  const [existing, setExisting] = useState(false);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  useEffect(() => {
    if (!token) return;
    let current = true;
    fetch(`${apiUrl}/api/player-claims/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(res => res.ok ? res.json() : Promise.reject(new Error("Could not load claims.")))
      .then(data => { if (current) setClaims(data.claims || []); })
      .catch(() => { if (current) setStatus("Could not load your claims. Refresh to retry."); });
    return () => { current = false; };
  }, [apiUrl, token]);

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (existing && !selectedPlayer?._id) return setStatus("Search for the athlete first.");
    setBusy(true);
    setStatus("");
    try {
      const res = await fetch(`${apiUrl}/api/player-claims/request`, {
        method: "POST", headers, body: JSON.stringify({
          applicantCapacity: "parent_guardian",
          authorityConsent: form.has("authorityConsent"),
          dateOfBirth: form.get("dateOfBirth"),
          shareCard: !existing && form.has("shareCard"),
          team: form.get("team") || "", league: form.get("league") || "", position: form.get("position") || "",
          playerName: existing ? selectedPlayer.name : form.get("playerName"),
          ...(existing ? { prospectId: selectedPlayer._id } : { claimType: "new_player_profile" }),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setClaims(current => [data.claim, ...current.filter(c => c._id !== data.claim._id)]);
      setStatus("Request received. An administrator must independently verify your identity, age of athlete and legal authority.");
    } catch (error) { setStatus(error.message || "Could not submit request."); }
    finally { setBusy(false); }
  }
  async function makePrivate(claim) {
    try {
      const res = await fetch(`${apiUrl}/api/player-claims/${claim._id}/private`, { method: "PATCH", headers });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setClaims(current => current.map(c => c._id === claim._id ? data.claim : c));
      setStatus("Card made private.");
    } catch (error) { setStatus(error.message || "Could not make profile private."); }
  }
  return <section className="dashboard-card">
    <h2>Manage your athlete’s profile</h2>
    <p className="muted">For athletes under 19, a legal parent or guardian must request verification. A new card is private by default.</p>
    <form className="auth-form" onSubmit={submit}>
      {selectedPlayer?._id && <label><input type="checkbox" checked={existing} onChange={e => setExisting(e.target.checked)} /> Claim selected athlete: {selectedPlayer.name}</label>}
      {!existing && <label>Athlete’s name<input name="playerName" className="scout-input" required maxLength={100} /></label>}
      {!existing && <><label>Team (optional)<input name="team" className="scout-input" maxLength={100} /></label><label>League (optional)<input name="league" className="scout-input" maxLength={100} /></label><label>Position (optional)<input name="position" className="scout-input" maxLength={30} /></label></>}
      <label>Athlete’s birth date (private)<input name="dateOfBirth" className="scout-input" type="date" required /></label>
      <label><input name="authorityConsent" type="checkbox" required /> I am this athlete’s legal parent or guardian and authorize independent verification.</label>
      {!existing && <label><input name="shareCard" type="checkbox" /> After verification, allow active members to find the limited card (name, team, league, position and consented Genesis credit; no exact birth date or photo).</label>}
      <button className="button-link" disabled={busy} type="submit">{busy ? "Submitting…" : "Request verification"}</button>
    </form>
    {status && <p role="status">{status}</p>}
    {claims.map(claim => <div key={claim._id}>
      <p>{claim.playerName} — {claim.status}</p>
      {claim.status === "approved" && claim.claimType === "new_player_profile" && claim.consent?.shareCard && <button className="button-link secondary" onClick={() => makePrivate(claim)}>Make card private</button>}
    </div>)}
  </section>;
}
