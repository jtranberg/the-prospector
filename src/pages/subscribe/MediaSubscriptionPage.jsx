import "../../components/EditorialWorkspace.css";
import "../../styles/EditorialAccount.css";
import { useState } from "react";
import { Link } from "react-router-dom";

export default function MediaSubscriptionPage() {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function startCheckout() {
    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("prospector-auth-token");

      const response = await fetch(
        `${import.meta.env.VITE_API_BASE_URL}/api/billing/create-checkout-session`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            plan: "media",
          }),
        },
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to start checkout.");
      }

      window.location.href = data.url;
    } catch (err) {
      setError(err.message || "Unable to start checkout.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app-shell editorial-dashboard editorial-account editorial-checkout">
      <section className="dashboard-card auth-card">
        <p className="eyebrow">United Sports Prospects</p>

        <h1>Media Membership</h1>

        <p className="muted">
          Research players, uncover compelling stories, prepare interviews, and
          build richer hockey content with professional prospect intelligence.
        </p>

        <div className="subscription-price">
          <strong>$25.00 CAD</strong>
          <span>/ month</span>
        </div>

        <ul className="subscription-features">
          <li>Advanced Prospect Search</li>
          <li>Global Player Database</li>
          <li>Player Profiles & Statistics</li>
          <li>Story Finder Research Tools</li>
          <li>Interview Preparation</li>
          <li>League, Team & Country Discovery</li>
          <li>Shareable Player Profiles</li>
          <li>Continuous Feature Updates</li>
        </ul>

        {error && <p className="error-text">{error}</p>}

        <button
          className="button-link"
          type="button"
          onClick={startCheckout}
          disabled={loading}
        >
          {loading ? "Opening Checkout..." : "Continue to Secure Checkout"}
        </button>

        <p className="muted">
          Not ready? <Link to="/billing">Return to billing</Link>
        </p>
      </section>
    </main>
  );
}