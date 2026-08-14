import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";

function getWorkspaceLabels(workspaceType) {
  switch (workspaceType) {
    case "":
      return {
        eyebrow: "Join United Sports Prospects",
        intro:
          "Choose the experience that best matches how you'll use The Prospector.",
        workspaceLabel: "Workspace Name",
        workspacePlaceholder: "My Workspace",
        workspaceDescription:
          "Choose your account type below and we'll tailor your workspace experience.",
        submit: "Create Account",
        loading: "Creating Account...",
      };

    case "PLAYER":
      return {
        eyebrow: "Create Your Career",
        intro: "Create your personal career space.",
        workspaceLabel: "Career Name",
        workspacePlaceholder: "My Hockey Journey",
        workspaceDescription:
          "The name of your career space. It appears on your dashboard, timeline, and player experience.",
        submit: "Create My Career",
        loading: "Creating Career...",
      };

    case "FAMILY":
      return {
        eyebrow: "Create Your Family Hub",
        intro: "Create your family career preservation hub.",
        workspaceLabel: "Family Hub Name",
        workspacePlaceholder: "The Smith Family",
        workspaceDescription:
          "The name of your family hub. It appears on your dashboard and shared family experiences.",
        submit: "Create My Family Hub",
        loading: "Creating Family Hub...",
      };

    case "MEDIA":
      return {
        eyebrow: "Create Your Media Desk",
        intro: "Create your media contribution space.",
        workspaceLabel: "Media Desk Name",
        workspacePlaceholder: "Victoria Sports Media",
        workspaceDescription:
          "The name of your media desk. It appears on contributions, enrichments, and published media.",
        submit: "Create My Media Desk",
        loading: "Creating Media Desk...",
      };

    case "TEAM":
      return {
        eyebrow: "Create Your Team HQ",
        intro: "Create your team intelligence workspace.",
        workspaceLabel: "Team HQ Name",
        workspacePlaceholder: "Cowichan Capitals",
        workspaceDescription:
          "The name of your Team HQ. It appears throughout your scouting and organizational workspace.",
        submit: "Create My Team HQ",
        loading: "Creating Team HQ...",
      };

    case "FAN":
      return {
        eyebrow: "Create Your Fan Hub",
        intro: "Create your personalized fan experience.",
        workspaceLabel: "Fan Hub Name",
        workspacePlaceholder: "Jay's Hockey Hub",
        workspaceDescription:
          "The name of your fan hub. It appears on your dashboard and saved player experiences.",
        submit: "Create My Fan Hub",
        loading: "Creating Fan Hub...",
      };

    case "SCOUT":
    default:
      return {
        eyebrow: "Create Your Prospector",
        intro: "Create your private scouting workspace.",
        workspaceLabel: "Prospector Name",
        workspacePlaceholder: "My Prospector",
        workspaceDescription:
          "The name of your private scouting workspace. It appears on your dashboard, browser tab, reports, and shared player cards.",
        submit: "Create My Prospector",
        loading: "Creating Prospector...",
      };
  }
}

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    workspaceName: "",
    workspaceType: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const labels = getWorkspaceLabels(form.workspaceType);

  function updateField(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!form.workspaceType) {
      setError("Please choose an account type.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (form.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    try {
      setLoading(true);

      await register({
        name: form.name,
        workspaceName: form.workspaceName,
        workspaceType: form.workspaceType,
        email: form.email,
        password: form.password,
      });

      const subscriptionRoutes = {
        SCOUT: "/subscribe/scout",
        PLAYER: "/subscribe/player",
        FAMILY: "/subscribe/family",
        MEDIA: "/subscribe/media",
        FAN: "/subscribe/fan",
      };

      const subscriptionRoute =
        subscriptionRoutes[form.workspaceType];

      if (subscriptionRoute) {
        navigate(subscriptionRoute, {
          replace: true,
        });

        return;
      }

      // TEAM does not currently have a dedicated
      // Stripe subscription page.
      navigate("/billing", {
        replace: true,
      });
    } catch (err) {
      setError(err.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app-shell">
      <section className="dashboard-card auth-card">
        <p className="eyebrow">{labels.eyebrow}</p>

        <h1>Register</h1>

        <p className="muted">{labels.intro}</p>

        <form
          className="auth-form"
          onSubmit={handleSubmit}
        >
          <label>
            Your Name
            <br />

            <small className="muted">
              Your personal account name used for your profile.
            </small>

            <input
              className="scout-input"
              type="text"
              name="name"
              value={form.name}
              onChange={updateField}
              autoComplete="name"
              placeholder="eg. User Name"
            />
          </label>

          <label>
            {labels.workspaceLabel}

            <small className="muted">
              {labels.workspaceDescription}
            </small>

            <input
              className="scout-input"
              type="text"
              name="workspaceName"
              value={form.workspaceName}
              onChange={updateField}
              placeholder={labels.workspacePlaceholder}
              maxLength={100}
            />
          </label>

          <p className="muted">
            Leave this blank and we&apos;ll create one automatically.
          </p>

          <label>
            I am registering as

            <small className="muted">
              <br />
              Select the experience that best matches how
              you&apos;ll use The Prospector.
            </small>

            <select
              className="scout-input"
              name="workspaceType"
              value={form.workspaceType}
              onChange={updateField}
              required
            >
              <option value="" disabled>
                Choose your account type...
              </option>

              <option value="SCOUT">
                Scout / Prospector
              </option>

              <option value="PLAYER">
                Player / Career
              </option>

              <option value="FAMILY">
                Family Hub
              </option>

              <option value="MEDIA">
                Media Desk
              </option>

              <option value="TEAM">
                Team HQ
              </option>

              <option value="FAN">
                Fan Hub
              </option>
            </select>
          </label>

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

          <label>
            Password

            <input
              className="scout-input"
              type="password"
              name="password"
              value={form.password}
              onChange={updateField}
              autoComplete="new-password"
              required
            />
          </label>

          <label>
            Confirm Password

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

          {error && (
            <p className="error-text">{error}</p>
          )}

          <button
            className="button-link"
            type="submit"
            disabled={loading}
          >
            {loading
              ? labels.loading
              : labels.submit}
          </button>
        </form>

        <p className="muted">
          Already have an account?{" "}
          <Link to="/login">Log in here</Link>
        </p>
      </section>
    </main>
  );
}