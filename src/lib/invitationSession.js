// Session-only data is used to return to the invitation after Stripe Checkout.
// Never store raw invitation tokens in analytics, URLs sent to the server or localStorage.
const KEY = "prospector-invitation-session-v1";
const MAX_AGE = 2 * 60 * 60 * 1000;

export function readInvitationSession() {
  try {
    const item = JSON.parse(sessionStorage.getItem(KEY) || "null");
    if (item && Date.now() - item.savedAt < MAX_AGE) return item;
    sessionStorage.removeItem(KEY);
  } catch { /* storage may be blocked */ }
  return null;
}

export function writeInvitationSession(value) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...value, savedAt: Date.now() }));
    return true;
  } catch { return false; }
}

export function clearInvitationSession() {
  try { sessionStorage.removeItem(KEY); } catch { /* storage may be blocked */ }
}

export function invitationTokenFromHash(hash) {
  const token = new URLSearchParams(hash.replace(/^#/, "")).get("invitation");
  return /^[a-f0-9]{64}$/.test(token || "") ? token : "";
}
