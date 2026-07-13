import { useState } from "react";

const HOCKEY_APP_URL =
  import.meta.env.VITE_HOCKEY_APP_URL ||
  "http://localhost:5173";

export default function TopNav() {
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  return (
    <nav className="football-top-nav">
      <a href="/" className="football-nav-brand">
        United Sports Prospects
      </a>

      <div className="football-nav-links">
        <a href="/">Dashboard</a>
      </div>

      <div className="football-nav-auth">
        <div className="football-account-menu">
          <button
            className="football-account-button"
            type="button"
            onClick={() =>
              setAccountMenuOpen((open) => !open)
            }
            aria-expanded={accountMenuOpen}
          >
            My Account ▾
          </button>

          {accountMenuOpen ? (
            <div className="football-account-dropdown">
              <div className="football-account-summary">
                <strong>United Sports Prospects</strong>
              </div>

              <div className="football-account-divider" />

              <div className="football-account-section-title">
                My Sports
              </div>

              <a href={HOCKEY_APP_URL}>
                Hockey Prospector
              </a>

              <div className="football-account-divider" />

              <div className="football-account-section-title">
                Account
              </div>

              <a href={`${HOCKEY_APP_URL}/workspace-settings`}>
                Workspace Settings
              </a>

              <a href={`${HOCKEY_APP_URL}/billing`}>
                Billing
              </a>

              <a href={`${HOCKEY_APP_URL}/trust`}>
                Trust Center
              </a>

              <a href={`${HOCKEY_APP_URL}/change-password`}>
                Change Password
              </a>

              <a href={`${HOCKEY_APP_URL}/delete-my-data`}>
                Delete My Account Data
              </a>

              <span className="football-session-badge">
                Secure Session
              </span>

              <a
                href={`${HOCKEY_APP_URL}/`}
                className="football-logout-link"
              >
                Return to Hockey
              </a>
            </div>
          ) : null}
        </div>
      </div>
    </nav>
  );
}