import {
  ACTIVITY_EVENTS,
  CONSENT_VERSION,
} from "./activityEvents";

import { analytics as heyCatch } from "@heycatch/sdk";
import { isAnalyticsEnvironment, isAnalyticsTrafficAllowed } from "./analyticsTraffic.js";

export const CONSENT_KEY = "prospector-cookie-consent";

const GA_ID = "G-0SH1F8KHRR";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:5050";

const recent = new Map();

let initialized = false;
let configured = false;
let heyCatchConsent;
let verifiedToken = null;
let platformRole = null;
let membershipType = "visitor";
let lastSentMembership = null;
const MEMBERSHIP_TYPES = new Set(["ambassador", "trial", "paid", "free", "unverified"]);

function analyticsEnvironment() {
  return { production: import.meta.env.PROD, hostname: window.location.hostname };
}

export function analyticsEnvironmentAllowed() {
  return isAnalyticsEnvironment(analyticsEnvironment());
}

// Called synchronously as login, session restore, refresh and logout complete.
export function setAnalyticsAccount(token, user) {
  verifiedToken = token || null;
  platformRole = user?.platformRole || null;
  // Old API responses during a split deployment must not fabricate a paid member.
  membershipType = !token ? "visitor" :
    MEMBERSHIP_TYPES.has(user?.analyticsMembershipType) ? user.analyticsMembershipType : "unverified";
  if (initialized) syncAnalyticsConsent();
}

export function readConsent() {
  try {
    const value = JSON.parse(
      localStorage.getItem(CONSENT_KEY),
    );

    return value?.version === CONSENT_VERSION
      ? value
      : null;
  } catch {
    return null;
  }
}

export function analyticsAllowed() {
  try {
    return readConsent()?.choice === "accepted" && isAnalyticsTrafficAllowed({
      ...analyticsEnvironment(),
      token: localStorage.getItem("prospector-auth-token"),
      verifiedToken,
      platformRole,
    });
  } catch {
    return false;
  }
}

export function saveConsent(choice) {
  try {
    localStorage.setItem(
      CONSENT_KEY,
      JSON.stringify({
        choice,
        version: CONSENT_VERSION,
        timestamp: new Date().toISOString(),
      }),
    );
  } catch {
    // Keep analytics off if the choice cannot be stored.
    return false;
  }

  window.dispatchEvent(
    new Event("prospector-consent-changed"),
  );

  return true;
}

function syncMembershipProperty() {
  if (!analyticsAllowed() || typeof window.gtag !== "function" || lastSentMembership === membershipType) {
    return;
  }
  window.gtag("set", "user_properties", { membership_type: membershipType });
  lastSentMembership = membershipType;
}

function syncAnalyticsConsent() {
  const allowed = analyticsAllowed();
  window[`ga-disable-${GA_ID}`] = !allowed;
  if (analyticsEnvironmentAllowed() && heyCatchConsent !== allowed) {
    heyCatchConsent = allowed;

    if (allowed) {
      heyCatch.optInCapturing();
    } else {
      heyCatch.optOutCapturing();
    }
  }

  if (!allowed) {
    recent.clear();
    lastSentMembership = null;
    return;
  }

  if (configured) {
    syncMembershipProperty();
    return;
  }

  configured = true;

  window.dataLayer = window.dataLayer || [];

  window.gtag = function () {
    window.dataLayer.push(arguments);
  };

  window.gtag("js", new Date());
  syncMembershipProperty();

  // Keep personal page titles and URL parameters out of analytics.
  window.gtag("config", GA_ID, {
    send_page_view: false,
    page_title: "The Prospector",
    page_location: `${window.location.origin}/`,
    page_referrer: "",
  });

  const script = document.createElement("script");

  script.async = true;
  script.src =
    `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  script.id = "prospector-analytics-tag";

  document.head.appendChild(script);
}

export function initializeAnalytics() {
  if (initialized) {
    return;
  }

  initialized = true;

  window.addEventListener(
    "prospector-consent-changed",
    syncAnalyticsConsent,
  );

  window.addEventListener(
    "storage",
    syncAnalyticsConsent,
  );

  syncAnalyticsConsent();
}

export function trackEvent(eventName, parameters = {}) {
  const supported =
    ACTIVITY_EVENTS.includes(eventName) ||
    eventName === "page_view" || eventName === "sign_up";

  if (!analyticsAllowed() || !supported) {
    return;
  }

  let token;

  try {
    token = localStorage.getItem(
      "prospector-auth-token",
    );
  } catch {
    return;
  }

  const cooldown =
    eventName === "app_open"
      ? 30 * 60_000
      : 1_000;

  // Context stays in this browser and is never transmitted.
  const key = [
    token || "anonymous",
    eventName,
    parameters.context || "",
  ].join(":");

  const now = Date.now();

  if (now - (recent.get(key) || 0) < cooldown) {
    return;
  }

  recent.set(key, now);

  if (recent.size > 500) {
    recent.delete(recent.keys().next().value);
  }

  const safeParameters = {
    // Event-time snapshot is useful when the same browser changes its membership.
    membership_at_event: membershipType,
    page_title: "The Prospector",
    page_location: `${window.location.origin}/app`,
    page_referrer: "",
  };

  const roles = [
    "scout",
    "player",
    "family",
    "media",
    "fan",
    "team",
  ];

  if (roles.includes(parameters.card_mode)) {
    safeParameters.card_mode = parameters.card_mode;
  }

  if (eventName === "sign_up") {
    safeParameters.method = "email";
    if (roles.includes(parameters.account_type)) {
      safeParameters.account_type = parameters.account_type;
    }
  }

  if (eventName === "page_view") {
    const safePaths = [
      "/",
      "/register",
      "/login",
      "/dashboard",
      "/prospects",
      "/billing",
      "/app",
    ];

    safeParameters.page_path =
      safePaths.includes(parameters.page_path)
        ? parameters.page_path
        : "/app";

    safeParameters.page_location =
      window.location.origin +
      safeParameters.page_path;
  }

  if (typeof window.gtag === "function") {
    syncMembershipProperty();
    window.gtag(
      "event",
      eventName,
      safeParameters,
    );
  }

  // Anonymous page views go only to consented Google Analytics.
  if (!token || !ACTIVITY_EVENTS.includes(eventName)) {
    return;
  }

  // Account identity is supplied through authentication,
  // not through the event payload.
  void fetch(`${API_BASE}/api/activity`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      eventName,
      eventId: crypto.randomUUID(),
      consentVersion: CONSENT_VERSION,
    }),
    keepalive: true,
  }).catch(() => {
    // Analytics failures must not interrupt the application.
  });
}