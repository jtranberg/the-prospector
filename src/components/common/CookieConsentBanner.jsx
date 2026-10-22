import { Link } from "react-router-dom";
import { useEffect, useState } from "react";

import {
  readConsent,
  saveConsent,
} from "../../lib/analytics";

export default function CookieConsentBanner() {
  const [choice, setChoice] = useState(readConsent);

  useEffect(() => {
    function refreshChoice() {
      setChoice(readConsent());
    }

    function openSettings() {
      setChoice(null);
    }

    window.addEventListener(
      "prospector-consent-changed",
      refreshChoice,
    );

    window.addEventListener(
      "storage",
      refreshChoice,
    );

    window.addEventListener(
      "prospector-open-cookie-settings",
      openSettings,
    );

    return () => {
      window.removeEventListener(
        "prospector-consent-changed",
        refreshChoice,
      );

      window.removeEventListener(
        "storage",
        refreshChoice,
      );

      window.removeEventListener(
        "prospector-open-cookie-settings",
        openSettings,
      );
    };
  }, []);

  function handleConsent(selection) {
    saveConsent(selection);

    setChoice({
      choice: selection,
    });
  }

  if (choice?.choice) {
    return null;
  }

  return (
    <aside
      className="cookie-banner"
      role="dialog"
      aria-label="Cookie Notice"
    >
      <div className="cookie-content">
        <strong>Cookie Notice</strong>

        <p>
          The Prospector uses essential storage for sign-in
          and preferences. With your consent, we also use
          Google Analytics and record signed-in feature
          activity to understand trial usage and improve
          the product. You can change this choice on the
          Cookie Policy page.
        </p>

        <Link to="/cookies">
          Read our Cookie Policy
        </Link>
      </div>

      <div className="cookie-actions">
        <button
          className="button-link"
          type="button"
          onClick={() => handleConsent("essential-only")}
        >
          Essential Only
        </button>

        <button
          className="button-link"
          type="button"
          onClick={() => handleConsent("accepted")}
        >
          Accept All
        </button>
      </div>
    </aside>
  );
}