import { useEffect, useState } from "react";
import { useAuth } from "../../hooks/useAuth";

const API_BASE = "http://localhost:5050/api";

export default function AdminClaimsPage() {
  const { token, user } = useAuth();

  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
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

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Could not load pending claims.");
      }

      setClaims(data.claims || []);
    } catch (err) {
      setError(err.message || "Could not load pending claims.");
    } finally {
      setLoading(false);
    }
  }

  async function updateClaimStatus(claimId, action) {
    try {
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
          }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `Could not ${action} claim.`);
      }

      setActionMessage(data.message || `Claim ${action}d.`);
      await loadClaims();
    } catch (err) {
      setError(err.message || `Could not ${action} claim.`);
    }
  }

  useEffect(() => {
    let ignore = false;

    async function fetchClaims() {
      if (!token || !isAdmin) {
        if (!ignore) setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const response = await fetch(`${API_BASE}/player-claims/pending`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Could not load pending claims.");
        }

        if (!ignore) {
          setClaims(data.claims || []);
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message || "Could not load pending claims.");
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    fetchClaims();

    return () => {
      ignore = true;
    };
  }, [token, isAdmin]);

  if (!isAdmin) {
    return (
      <main className="app-shell">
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
    <main className="app-shell">
      <section className="dashboard-card">
        <p className="eyebrow">Admin Dashboard</p>
        <h1>Player Claim Approvals</h1>

        <p className="muted">
          Review pending player verification requests and approve access when
          the athlete has been confirmed.
        </p>

        {loading && <p className="muted">Loading pending claims...</p>}
        {error && <p className="error-text">{error}</p>}
        {actionMessage && <p className="success-text">{actionMessage}</p>}
      </section>

      <section className="dashboard-card">
        <div className="section-header">
          <div>
            <p className="eyebrow">Pending</p>
            <h2>{claims.length} Verification Requests</h2>
          </div>
        </div>

        {!loading && claims.length === 0 && (
          <p className="muted">No pending player claims right now.</p>
        )}

        <div className="claim-list">
          {claims.map((claim) => (
            <article className="claim-card" key={claim._id}>
              <div>
                <p className="eyebrow">{claim.claimType}</p>
                <h3>{claim.playerName}</h3>

                <p className="muted">
                  Email: {claim.contactEmail || "No email provided"}
                </p>

                <p className="muted">
                  Elite ID: {claim.eliteId || "Not provided"}
                </p>

                <p className="muted">
                  Prospect ID: {claim.prospectId || "New player profile"}
                </p>

                <p className="muted">
                  Status: <strong>{claim.status}</strong>
                </p>
              </div>

              <div className="dashboard-actions">
                <button
                  className="button-link"
                  type="button"
                  onClick={() => updateClaimStatus(claim._id, "approve")}
                >
                  Approve
                </button>

                <button
                  className="button-link secondary"
                  type="button"
                  onClick={() => updateClaimStatus(claim._id, "reject")}
                >
                  Reject
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
