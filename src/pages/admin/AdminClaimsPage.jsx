import EditorialAdminNav from "../../components/EditorialAdminNav";
import { useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";

const API_URL =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:5050";

const API_BASE = `${API_URL}/api`;

function hasTemporaryEliteId(claim) {
  const eliteId = String(claim?.eliteId || "").trim();

  return !eliteId || eliteId.toUpperCase().startsWith("PLAYER-");
}

export default function AdminClaimsPage() {
  const { token, user } = useAuth();

  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeClaimId, setActiveClaimId] = useState("");
  const [eliteIdInputs, setEliteIdInputs] = useState({});
  const [verification, setVerification] = useState({});
  const [actionMessage, setActionMessage] = useState("");
  const [error, setError] = useState("");

  const isAdmin = user?.platformRole === "ADMIN";

  async function loadClaims() {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API_BASE}/player-claims/pending`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "Could not load player claims.");
      }

      setClaims(data.claims || []);
    } catch (err) {
      setError(err.message || "Could not load player claims.");
    } finally {
      setLoading(false);
    }
  }

  async function updateClaimStatus(claimId, action) {
    try {
      setActiveClaimId(claimId);
      setActionMessage("");
      setError("");

      const response = await fetch(
        `${API_BASE}/player-claims/${claimId}/${action}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            adminNotes: "",
            ...(action === "approve" ? verification[claimId] : {}),
          }),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || `Could not ${action} claim.`);
      }

      setActionMessage(data.message || `Claim ${action}d.`);
      await loadClaims();
    } catch (err) {
      setError(err.message || `Could not ${action} claim.`);
    } finally {
      setActiveClaimId("");
    }
  }

  async function attachEliteId(event, claim) {
    event.preventDefault();

    const eliteId = String(eliteIdInputs[claim._id] || "").trim();

    if (!eliteId) {
      setError("Enter the Profile ID or paste the official player profile URL.");
      return;
    }

    try {
      setActiveClaimId(claim._id);
      setActionMessage("");
      setError("");

      const response = await fetch(
        `${API_BASE}/player-claims/${claim._id}/elite-id`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ eliteId }),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "Could not attach the Profile ID.");
      }

      setEliteIdInputs((current) => {
        const next = { ...current };
        delete next[claim._id];
        return next;
      });
      setActionMessage(data.message || "Profile ID attached successfully.");
      await loadClaims();
    } catch (err) {
      setError(err.message || "Could not attach the Profile ID.");
    } finally {
      setActiveClaimId("");
    }
  }

  useEffect(() => {
    let ignore = false;

    async function fetchClaims() {
      if (!token || !isAdmin) return;

      try {
        const response = await fetch(`${API_BASE}/player-claims/pending`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(data.error || "Could not load player claims.");
        }

        if (!ignore) {
          setClaims(data.claims || []);
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message || "Could not load player claims.");
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    void fetchClaims();

    return () => {
      ignore = true;
    };
  }, [token, isAdmin]);

  if (!isAdmin) {
    return (
      <main className="app-shell editorial-dashboard editorial-admin">
        <section className="dashboard-card">
          <p className="eyebrow">Admin</p>
          <h1>Access Restricted</h1>
          <p className="muted">
            You need admin access to review player verification requests.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell editorial-dashboard editorial-admin editorial-claims">
      <EditorialAdminNav />
      <header className="editorial-operations-header">
        <p className="eyebrow">Admin Dashboard</p>
        <h1>Player Claim Approvals</h1>

        <p className="muted">
          Review player verification requests and attach official profile IDs
          after they are supplied by approved players.
        </p>

        {loading && <p className="muted">Loading player claims...</p>}
        {error && <p className="error-text">{error}</p>}
        {actionMessage && <p className="success-text">{actionMessage}</p>}
      </header>

      <section className="dashboard-card">
        <div className="section-header">
          <div>
            <p className="eyebrow">Admin Review</p>
            <h2>
              {claims.length} Player Request{claims.length === 1 ? "" : "s"}
            </h2>
          </div>
        </div>

        {!loading && claims.length === 0 && (
          <p className="muted">No player claims require attention.</p>
        )}

        <div className="claim-list">
          {claims.map((claim) => {
            const isWorking = activeClaimId === claim._id;
            const review = verification[claim._id] || {};
            const updateReview = (key, value) => setVerification(current => ({ ...current, [claim._id]: { ...current[claim._id], [key]: value } }));
            const canApprove = Boolean(claim.consent?.consentedAt && review.authorityVerified && review.ageVerified &&
              (!claim.consent.shareCard || review.sharingVerified) && review.verificationReference?.trim().length >= 10);
            const needsEliteId =
              claim.status === "approved" &&
              Boolean(claim.prospectId) &&
              hasTemporaryEliteId(claim);
            const approvalNeedsCompletion =
              claim.status === "approved" && !claim.prospectId;

            return (
              <article className="claim-card" key={claim._id}>
                <div>
                  <p className="eyebrow">{claim.claimType}</p>
                  <h3>{claim.playerName}</h3>

                  <p className="muted">
                    Email: {claim.contactEmail || "No email provided"}
                  </p>

                  <p className="muted">
                    Profile ID:{" "}
                    {hasTemporaryEliteId(claim)
                      ? "Pending"
                      : claim.eliteId}
                  </p>

                  <p className="muted">
                    Prospect ID: {claim.prospectId || "New player profile"}
                  </p>

                  <p className="muted">
                    Status: <strong>{claim.status}</strong>
                  </p>
                </div>

                {(claim.status === "pending" || approvalNeedsCompletion) && (
                  <section className="dashboard-card editorial-verification-panel">
                    <h4>Independent verification</h4>
                    {!claim.consent?.consentedAt ? <p className="error-text">Missing updated consent. Ask claimant to resubmit before approval.</p> : <>
                      <p>Applicant: {claim.consent.capacity === "parent_guardian" ? "Legal parent/guardian" : "Adult athlete"}</p>
                      <p>Birth date (private): {claim.consent.dateOfBirth}</p>
                      <p>Requested visibility: {claim.consent.shareCard ? "Limited card for active members" : "Private"}</p>
                      <label><input type="checkbox" checked={!!review.ageVerified} onChange={e => updateReview("ageVerified", e.target.checked)} /> I independently verified the athlete’s identity and age.</label>
                      <label><input type="checkbox" checked={!!review.authorityVerified} onChange={e => updateReview("authorityVerified", e.target.checked)} /> I independently verified the claimant’s identity and legal authority (not just their checkbox or invitation).</label>
                      {claim.consent.shareCard && <label><input type="checkbox" checked={!!review.sharingVerified} onChange={e => updateReview("sharingVerified", e.target.checked)} /> I verified permission to share the limited card with active members.</label>}
                      <label>Verification method and reference (no ID scans or document numbers)<textarea className="scout-input" maxLength={500} value={review.verificationReference || ""} onChange={e => updateReview("verificationReference", e.target.value)} /></label>
                    </>}
                  </section>
                )}
                {claim.status === "pending" && (
                  <div className="dashboard-actions">
                    <button
                      className="button-link"
                      type="button"
                      onClick={() =>
                        updateClaimStatus(claim._id, "approve")
                      }
                      disabled={isWorking || !canApprove}
                    >
                      {isWorking ? "Working..." : "Approve"}
                    </button>

                    <button
                      className="button-link secondary"
                      type="button"
                      onClick={() => updateClaimStatus(claim._id, "reject")}
                      disabled={isWorking}
                    >
                      Reject
                    </button>
                  </div>
                )}

                {approvalNeedsCompletion && (
                  <div className="dashboard-actions">
                    <button
                      className="button-link"
                      type="button"
                      onClick={() =>
                        updateClaimStatus(claim._id, "approve")
                      }
                      disabled={isWorking || !canApprove}
                    >
                      {isWorking ? "Working..." : "Complete Approval"}
                    </button>
                  </div>
                )}

                {needsEliteId && (
                  <form
                    className="family-player-search"
                    onSubmit={(event) => attachEliteId(event, claim)}
                  >
                    <label htmlFor={`elite-id-${claim._id}`}>
                      Official Profile ID
                    </label>

                    <input
                      id={`elite-id-${claim._id}`}
                      className="scout-input"
                      type="text"
                      inputMode="numeric"
                      value={eliteIdInputs[claim._id] || ""}
                      onChange={(event) =>
                        setEliteIdInputs((current) => ({
                          ...current,
                          [claim._id]: event.target.value,
                        }))
                      }
                      placeholder="Profile ID or player profile URL"
                      disabled={isWorking}
                    />

                    <button
                      className="button-link"
                      type="submit"
                      disabled={isWorking}
                    >
                      {isWorking ? "Attaching..." : "Attach Profile ID"}
                    </button>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
