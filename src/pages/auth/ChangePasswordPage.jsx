import "../../components/EditorialWorkspace.css";
import "../../styles/EditorialAccount.css";
import { useState } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";

export default function ChangePasswordPage() {
  const { changePassword, user } = useAuth();

  const mustChangePassword = Boolean(user?.mustChangePassword);

  const [form, setForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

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

    if (form.newPassword !== form.confirmPassword) {
      setError("New passwords do not match.");
      return;
    }

    if (form.newPassword.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    try {
      setLoading(true);

      await changePassword(form.currentPassword, form.newPassword);

      setSuccess(
        mustChangePassword
          ? "Your account has been activated successfully."
          : "Password updated successfully.",
      );

      setForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } catch (err) {
      setError(err.message || "Unable to update password.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app-shell editorial-dashboard editorial-account editorial-security">
      <section className="dashboard-card auth-card">
        <p className="eyebrow">
          {mustChangePassword
            ? (user?.plan === "founder" ? "Ambassador Account Setup" : "Account Setup")
            : "Account Security"}
        </p>

        <h1>{mustChangePassword ? "Set Your Password" : "Change Password"}</h1>

        <p className="muted">
          {mustChangePassword
            ? "Use the temporary password provided by the administrator, then create your permanent password."
            : "Keep your account secure by using a strong password that you don't use anywhere else."}
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            {mustChangePassword ? "Temporary Password" : "Current Password"}
            <input
              className="scout-input"
              type="password"
              name="currentPassword"
              value={form.currentPassword}
              onChange={updateField}
              autoComplete="off"
              placeholder={
                mustChangePassword
                  ? "Enter temporary password"
                  : "Enter current password"
              }
              required
            />
          </label>

          <label>
            New Password
            <input
              className="scout-input"
              type="password"
              name="newPassword"
              value={form.newPassword}
              onChange={updateField}
              autoComplete="new-password"
              required
            />
          </label>

          <label>
            Confirm New Password
            <input
              className="scout-input"
              type="password"
              name="confirmPassword"
              value={form.confirmPassword}
              onChange={updateField}
              autoComplete="new-password"
              required
            />
          </label>

          {error && <p className="error-text">{error}</p>}
          {success && <p className="success-text">{success}</p>}

          <button className="button-link" type="submit" disabled={loading}>
            {loading
              ? "Updating Password..."
              : mustChangePassword
                ? "Activate My Account"
                : "Update Password"}
          </button>
        </form>

        {!mustChangePassword && (
          <div
            style={{
              marginTop: "2rem",
              display: "flex",
              gap: "1rem",
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            <Link className="button-link" to="/">
              Dashboard
            </Link>

            <Link className="button-link" to="/delete-my-data">
              Delete My Account Data
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}