import "../../components/EditorialWorkspace.css";
import "../../styles/EditorialAccount.css";
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import { readInvitationSession } from "../../lib/invitationSession";
import { Eye, EyeOff } from "lucide-react";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || (readInvitationSession() ? "/invite" : "/dashboard");

  const [form, setForm] = useState({
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  function updateField(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      setLoading(true);
      setError("");

      const loggedInUser = await login(form);

      if (loggedInUser?.mustChangePassword) {
        navigate("/change-password", { replace: true });
        return;
      }

      navigate(from, { replace: true });
    } catch (err) {
      if (err.status === 401) {
        setError("Incorrect email or password.");
      } else if (err.status === 500) {
        setError("The server is temporarily unavailable. Please try again.");
      } else {
        setError(err.message || "Unable to log in. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app-shell editorial-dashboard editorial-account editorial-sign-in">
      <section className="dashboard-card auth-card">
        <p className="eyebrow">Secure Access</p>

        <h1>Log in to The Prospector</h1>

        <p className="muted">
          Access scouting tools, enrichment workflows, and protected platform
          features.
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            Email
            <input
              className="scout-input"
              type="email"
              name="email"
              value={form.email}
              onChange={updateField}
              autoComplete="email"
              required
            />
          </label>

          <div>
            <label htmlFor="login-password">Password</label>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "0.5rem",
              }}
            >
              <input
                id="login-password"
                className="scout-input"
                type={showPassword ? "text" : "password"}
                name="password"
                value={form.password}
                onChange={updateField}
                autoComplete="current-password"
                style={{ flex: 1, minWidth: 0 }}
                required
              />

              <button
  className="button-link secondary"
  type="button"
  style={{
    flex: "0 0 44px",
    width: 44,
    minWidth: 44,
    height: 44,
    margin: 0,
    padding: 0,
  }}
  aria-label={showPassword ? "Hide password" : "Show password"}
  aria-controls="login-password"
  aria-pressed={showPassword}
  onClick={() => setShowPassword((current) => !current)}
>
  {showPassword ? (
    <EyeOff size={20} aria-hidden="true" />
  ) : (
    <Eye size={20} aria-hidden="true" />
  )}
</button>
            </div>
          </div>

          {error && <p className="error-text">{error}</p>}

          <button className="button-link" type="submit" disabled={loading}>
            {loading ? "Logging in..." : "Log In"}
          </button>
        </form>

        <p className="muted">
          <Link to="/forgot-password">Forgot your password?</Link>
        </p>

        <p className="muted">
          Need an account? <Link to="/register">Register here</Link>
        </p>
      </section>
    </main>
  );
}
