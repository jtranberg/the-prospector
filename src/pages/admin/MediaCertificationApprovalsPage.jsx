import EditorialAdminNav from "../../components/EditorialAdminNav";
import { useEffect, useState } from "react";

import { useAuth } from "../../hooks/useAuth";
import { membershipLabel } from "../../lib/membershipLabel.js";

const API_URL =
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:5050";

export default function MediaCertificationApprovalsPage() {
  const { user, token } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actingOn, setActingOn] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;

    fetch(`${API_URL}/api/media-certifications/pending`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            data.error || "Could not load Media certification requests.",
          );
        }

        return data;
      })
      .then((data) => {
        if (!cancelled) {
          setRequests(data.requests || []);
        }
      })
      .catch((requestError) => {
        if (!cancelled) {
          setError(
            requestError instanceof TypeError
              ? "We could not reach the certification service. Please try again."
              : requestError.message ||
                  "Could not load Media certification requests.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleDecision(request, decision) {
    try {
      setActingOn(request.userId);
      setError("");
      setMessage("");

      const response = await fetch(
        `${API_URL}/api/media-certifications/${request.userId}/${decision}`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({}),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.error || `Could not ${decision} Media certification.`,
        );
      }

      const certId = data.certification?.mediaCertId;

      setRequests((current) =>
        current.filter((item) => item.userId !== request.userId),
      );
      setMessage(
        decision === "approve"
          ? `${request.name} approved${certId ? ` — ${certId}` : ""}.`
          : `${request.name} rejected.`,
      );
    } catch (requestError) {
      setError(
        requestError instanceof TypeError
          ? "We could not reach the certification service. Please try again."
          : requestError.message ||
              `Could not ${decision} Media certification.`,
      );
    } finally {
      setActingOn("");
    }
  }

  if (user?.platformRole !== "ADMIN") {
    return (
      <main className="app-shell editorial-dashboard editorial-admin">
        <section className="dashboard-card">
          <p className="eyebrow">Admin Dashboard</p>
          <h1>Access Restricted</h1>
          <p className="muted">
            Media certification approvals are available only to platform
            administrators.
          </p>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell editorial-dashboard editorial-admin editorial-media-admin">
      <EditorialAdminNav />
      <header className="editorial-operations-header">
        <p className="eyebrow">Admin Dashboard</p>
        <h1>Media Certification Approvals</h1>
        <p className="muted">
          Review Media membership verification requests and issue a permanent
          Prospector Certified Media ID after approval.
        </p>
      </header>

      <section className="dashboard-card">
        <p className="eyebrow">Pending</p>
        <h2>
          {requests.length} Certification Request
          {requests.length === 1 ? "" : "s"}
        </h2>

        {message && <p className="success-text">{message}</p>}
        {error && <p className="error-text">{error}</p>}

        {loading ? (
          <p className="muted">Loading certification requests...</p>
        ) : requests.length === 0 ? (
          <p className="muted">
            No Media certification requests are waiting for approval.
          </p>
        ) : (
          <div className="dashboard-grid">
            {requests.map((request) => (
              <article className="dashboard-card" key={request.userId}>
                <p className="eyebrow">Media Certification</p>
                <h2>{request.name}</h2>
                <p>Email: {request.email}</p>
                <p>Plan: {membershipLabel(request.plan || "media")}</p>
                <p>
                  Requested:{" "}
                  {request.requestedAt
                    ? new Date(request.requestedAt).toLocaleString()
                    : "Date unavailable"}
                </p>
                <p>
                  Status: <strong>{request.status}</strong>
                </p>

                <div className="dashboard-actions">
                  <button
                    className="button-link"
                    type="button"
                    onClick={() => handleDecision(request, "approve")}
                    disabled={Boolean(actingOn)}
                  >
                    {actingOn === request.userId ? "Working..." : "Approve"}
                  </button>

                  <button
                    className="button-link secondary"
                    type="button"
                    onClick={() => handleDecision(request, "reject")}
                    disabled={Boolean(actingOn)}
                  >
                    Reject
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
