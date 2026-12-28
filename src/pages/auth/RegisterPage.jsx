import "../../components/EditorialWorkspace.css";
import "../../styles/EditorialAccount.css";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import { readInvitationSession, suggestedRegistrationRole, INVITATION_ROLE_LABELS } from "../../lib/invitationSession";

const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim();
let turnstileScriptPromise;

function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);

  turnstileScriptPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = () => {
      if (window.turnstile) {
        resolve(window.turnstile);
      } else {
        reject(new Error("Turnstile did not initialize"));
      }
    };
    script.onerror = () => reject(new Error("Could not load Turnstile"));
    document.head.appendChild(script);
  });

  return turnstileScriptPromise;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const COMMON_EMAIL_SUFFIXES = ["com", "net", "org", "ca", "co", "io"];

function hasDuplicatedEmailSuffix(email) {
  const domain = String(email).split("@")[1] || "";

  return COMMON_EMAIL_SUFFIXES.some((suffix) =>
    domain.endsWith(`.${suffix}${suffix}`),
  );
}
const MINIMUM_PASSWORD_LENGTH = 8;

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

  const [invitationSession] = useState(() => readInvitationSession());
  const suggestedRole = suggestedRegistrationRole(invitationSession);
  const youthInvitation = Boolean(invitationSession?.incoming && invitationSession.recipientRole === "YOUTH_PLAYER");
  const [form, setForm] = useState({
    name: "",
    workspaceName: "",
    workspaceType: suggestedRole,
    email: "",
    confirmEmail: "",
    password: "",
    confirmPassword: "",
  });

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileError, setTurnstileError] = useState("");
  const turnstileContainer = useRef(null);
  const turnstileWidget = useRef(null);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY) return;

    let disposed = false;
    let widget;

    loadTurnstile()
      .then((turnstile) => {
        if (disposed || !turnstileContainer.current) return;

        function clearToken() {
          if (!disposed) setTurnstileToken("");
        }

        const id = turnstile.render(turnstileContainer.current, {
          sitekey: TURNSTILE_SITE_KEY,
          action: "register",
          "response-field": false,
          callback: (token) => {
            if (disposed) return;
            setTurnstileToken(token);
            setTurnstileError("");
          },
          "expired-callback": clearToken,
          "timeout-callback": clearToken,
          "error-callback": () => {
            if (disposed) return;
            clearToken();
            setTurnstileError("Signup verification was interrupted. Try again or reload this page.");
          },
        });

        widget = { turnstile, id };
        turnstileWidget.current = widget;
      })
      .catch(() => {
        if (!disposed) {
          setTurnstileError("Could not load signup verification. Reload this page to try again.");
        }
      });

    return () => {
      disposed = true;
      if (widget) {
        widget.turnstile.remove(widget.id);
        turnstileWidget.current = null;
      }
    };
  }, []);

  const labels = getWorkspaceLabels(form.workspaceType);
  const passwordIsLongEnough = form.password.length >= MINIMUM_PASSWORD_LENGTH;
  const passwordsMatch =
    Boolean(form.confirmPassword) && form.password === form.confirmPassword;

  function updateField(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));

    if (error) setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const cleanName = form.name.trim();
    const cleanWorkspaceName = form.workspaceName.trim();
    const cleanEmail = form.email.trim().toLowerCase();
    const cleanConfirmEmail = form.confirmEmail.trim().toLowerCase();

    if (!cleanName) {
      setError("Please enter your name.");
      return;
    }

    if (!form.workspaceType) {
      setError("Please choose an account type.");
      return;
    }

    if (!cleanEmail) {
      setError("Please enter your email address.");
      return;
    }

    if (cleanEmail !== cleanConfirmEmail) {
      setError("Email addresses do not match.");
      return;
    }

    if (
      !EMAIL_PATTERN.test(cleanEmail) ||
      hasDuplicatedEmailSuffix(cleanEmail)
    ) {
      setError(
        "Please check your email address. The domain ending may have been entered twice.",
      );
      return;
    }

    if (!passwordIsLongEnough) {
      setError(
        `Password must be at least ${MINIMUM_PASSWORD_LENGTH} characters.`,
      );
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!turnstileToken) {
      setError("Complete the signup verification and try again.");
      return;
    }

    try {
      setLoading(true);

      await register({
        name: cleanName,
        workspaceName: cleanWorkspaceName,
        workspaceType: form.workspaceType,
        email: cleanEmail,
        password: form.password,
        turnstileToken,
      });

      if (typeof window.gtag === "function") {
        window.gtag("event", "sign_up", {
          method: "email",
          account_type: form.workspaceType.toLowerCase(),
        });
      }

      const subscriptionRoutes = {
        SCOUT: "/subscribe/scout",
        PLAYER: "/subscribe/player",
        FAMILY: "/subscribe/family",
        MEDIA: "/subscribe/media",
        FAN: "/subscribe/fan",
      };

      const subscriptionRoute = subscriptionRoutes[form.workspaceType];

      if (subscriptionRoute) {
        navigate(subscriptionRoute, { replace: true });
        return;
      }

      navigate("/billing", { replace: true });
    } catch (err) {
      const message = String(err?.message || "");

      if (err?.status === 409 || /already exists/i.test(message)) {
        setError(
          "An account already exists for this email. Try logging in or reset your password.",
        );
      } else if (err instanceof TypeError) {
        setError(
          "We could not reach the registration service. Please try again.",
        );
      } else if (err?.status >= 500) {
        setError("Registration is temporarily unavailable. Please try again.");
      } else {
        setError(message || "Registration failed. Please try again.");
      }
    } finally {
      setLoading(false);
      setTurnstileToken("");
      const widget = turnstileWidget.current;
      if (widget) widget.turnstile.reset(widget.id);
    }
  }

  return (
    <main className="app-shell editorial-dashboard editorial-account editorial-registration">
      <section className="dashboard-card auth-card">
        <p className="eyebrow">{labels.eyebrow}</p>
        <h1>Register</h1>
        <p className="muted">{labels.intro}</p>

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <label>
            Your Name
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
              placeholder="e.g. User Name"
              maxLength={80}
              required
              disabled={loading}
            />
          </label>

          <label>
            {labels.workspaceLabel}
            <small className="muted">{labels.workspaceDescription}</small>
            <input
              className="scout-input"
              type="text"
              name="workspaceName"
              value={form.workspaceName}
              onChange={updateField}
              placeholder={labels.workspacePlaceholder}
              maxLength={100}
              disabled={loading}
            />
          </label>

          <p className="muted">
            Leave this blank and we&apos;ll create one automatically.
          </p>

          <label>
            I am registering as
            <small className="muted">
              Select the experience that best matches how you&apos;ll use The
              Prospector.
            </small>
            {suggestedRole && <small className="muted">{youthInvitation ? "This youth player invitation requires the parent or legal guardian to create a Family Hub account." : "Your invitation suggests " + INVITATION_ROLE_LABELS[suggestedRole] + ". You can change this selection."}</small>}
            <select
              className="scout-input"
              name="workspaceType"
              value={form.workspaceType}
              onChange={updateField}
              required
              disabled={loading || youthInvitation}
            >
              <option value="" disabled>
                Choose your account type...
              </option>
              <option value="SCOUT">Scout / Prospector</option>
              <option value="PLAYER">Player / Career</option>
              <option value="FAMILY">Family Hub</option>
              <option value="MEDIA">Media Desk</option>
              {/* <option value="TEAM">Team HQ</option> */}
              <option value="FAN">Fan Hub</option>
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
              inputMode="email"
              maxLength={254}
              required
              disabled={loading}
            />
          </label>
          <label>
            Confirm Email
            <input
              className="scout-input"
              type="email"
              name="confirmEmail"
              value={form.confirmEmail}
              onChange={updateField}
              autoComplete="off"
              inputMode="email"
              maxLength={254}
              required
              disabled={loading}
            />
          </label>

          <label>
            Password
            <small className="muted">
              Use at least {MINIMUM_PASSWORD_LENGTH} characters.
              {form.password &&
                (passwordIsLongEnough
                  ? " Requirement met."
                  : ` ${MINIMUM_PASSWORD_LENGTH - form.password.length} more required.`)}
            </small>
            <input
              className="scout-input"
              type="password"
              name="password"
              value={form.password}
              onChange={updateField}
              autoComplete="new-password"
              minLength={MINIMUM_PASSWORD_LENGTH}
              required
              disabled={loading}
            />
          </label>

          <label>
            Confirm Password
            {form.confirmPassword && (
              <small className={passwordsMatch ? "success-text" : "muted"}>
                {passwordsMatch ? "Passwords match." : "Passwords must match."}
              </small>
            )}
            <input
              className="scout-input"
              type="password"
              name="confirmPassword"
              value={form.confirmPassword}
              onChange={updateField}
              autoComplete="new-password"
              minLength={MINIMUM_PASSWORD_LENGTH}
              required
              disabled={loading}
            />
          </label>

          <div ref={turnstileContainer} />
          {(!TURNSTILE_SITE_KEY || turnstileError) && (
            <p className="error-text" role="alert">
              {turnstileError || "Signup verification is temporarily unavailable."}
            </p>
          )}

          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}

          <button className="button-link" type="submit" disabled={loading}>
            {loading ? labels.loading : labels.submit}
          </button>
        </form>

        <p className="muted">
          Already have an account? <Link to="/login">Log in here</Link>
        </p>
      </section>
    </main>
  );
}
