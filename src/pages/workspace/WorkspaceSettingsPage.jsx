import { useState } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5050";

export default function WorkspaceSettingsPage() {
  const { user } = useAuth();

  const [form, setForm] = useState({
    workspaceName:
      user?.workspaceName?.trim() ||
      (user?.name ? `${user.name}'s Prospector` : "My Prospector"),
    workspaceType: user?.workspaceType || "SCOUT",
    tagline: "Global Hockey Intelligence Platform",
  });

  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function updateField(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setSuccess("");
    setError("");

    if (!form.workspaceName.trim()) {
      setError("Workspace name is required.");
      return;
    }

    try {
      setLoading(true);

      const token = localStorage.getItem("prospector-auth-token");
      if (!token) {
  throw new Error("You must be logged in to save workspace settings.");
}

      const response = await fetch(`${API_BASE_URL}/api/auth/workspace`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: form.workspaceName,
          workspaceType: form.workspaceType,
          branding: {
            tagline: form.tagline,
          },
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Workspace settings failed to save.");
      }

      setSuccess("Workspace settings saved.");
    } catch (err) {
      setError(err.message || "Workspace settings failed to save.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app-shell">
      <section className="dashboard-card auth-card">
        <p className="eyebrow">Workspace Settings</p>

        <h1>My Prospector</h1>

        <p className="muted">
          Customize the name and identity of your Prospector workspace.
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            Workspace Name
            <small className="muted">
              This appears in your navbar, dashboard, browser tab, reports, and
              shared player cards.
            </small>

            <input
              className="scout-input"
              type="text"
              name="workspaceName"
              value={form.workspaceName}
              onChange={updateField}
              maxLength={100}
              required
            />
          </label>

          <label>
            Workspace Type
            <select
              className="scout-input"
              name="workspaceType"
              value={form.workspaceType}
              onChange={updateField}
            >
              <option value="SCOUT">Scout</option>
              <option value="TEAM">Team</option>
              <option value="PLAYER">Player</option>
              <option value="FAMILY">Family</option>
              <option value="MEDIA">Media</option>
              <option value="FAN">Fan</option>
            </select>
          </label>

          <label>
            Tagline
            <input
              className="scout-input"
              type="text"
              name="tagline"
              value={form.tagline}
              onChange={updateField}
              maxLength={140}
            />
          </label>

          {error && <p className="error-text">{error}</p>}

          {success && (
            <p className="muted" style={{ color: "#5cc489" }}>
              {success}
            </p>
          )}

          <button className="button-link" type="submit" disabled={loading}>
            {loading ? "Saving..." : "Save Workspace"}
          </button>
        </form>

        <div style={{ marginTop: "2rem" }}>
          <Link className="button-link" to="/dashboard">
            Back to Dashboard
          </Link>
        </div>
      </section>
    </main>
  );
}