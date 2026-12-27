import { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { readInvitationSession, writeInvitationSession, clearInvitationSession, invitationTokenFromHash } from "../lib/invitationSession";
import { trackEvent } from "../lib/analytics";
import "./InvitePlayerPage.css";

const API = import.meta.env.VITE_API_BASE_URL || "http://localhost:5050";
const ROLES = new Set(["scout", "player", "family", "media", "fan"]);
const EMPTY = { playerName: "", recipientEmail: "", permission: false, creditRequested: true, photo: null, photoPermission: false };

async function request(path, token, body) {
  const response = await fetch(API + "/api/player-invitations/" + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || "The invitation service is temporarily unavailable.");
  return result;
}

// Decode and re-encode locally to reduce size and strip original EXIF metadata.
async function preparePhoto(file) {
  if (!["image/jpeg", "image/png"].includes(file.type) || file.size > 10 * 1024 * 1024) {
    throw new Error("Choose a JPEG or PNG photo smaller than 10 MB.");
  }
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const scale = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Photo preparation is unavailable.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/jpeg", 0.75);
    const base64 = data.split(",")[1];
    if (!base64 || base64.length > 330000) throw new Error("Please choose a smaller photo.");
    return { type: "image/jpeg", base64 };
  } finally { bitmap.close(); }
}

export default function InvitePlayerPage() {
  const { user, token, authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [initial] = useState(() => readInvitationSession());
  const [incoming, setIncoming] = useState(() => invitationTokenFromHash(location.hash) || initial?.incoming || "");
  const [form, setForm] = useState(() => initial?.draft || EMPTY);
  const [preview, setPreview] = useState(null);
  const [profileRequested, setProfileRequested] = useState(false);
  const [guardian, setGuardian] = useState(false);
  const [birthDate, setBirthDate] = useState("");
  const [shareCard, setShareCard] = useState(false);
  const [credit, setCredit] = useState(false);
  const [sent, setSent] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);

  const hasAccess = user && (user.platformRole === "ADMIN" || user.lifetimeAccess ||
    ["active", "trialing"].includes(user.subscriptionStatus));
  const role = String(user?.workspaceType || "").toLowerCase();
  const subscriptionPath = ROLES.has(role) ? "/subscribe/" + role : "/billing";
  const mayClaim = ["player", "family"].includes(role);

  useEffect(() => {
    const raw = invitationTokenFromHash(location.hash);
    if (!raw) return;
    if (!writeInvitationSession({ incoming: raw })) {
      // Keep the fragment available if storage is blocked; never silently lose it.
      return;
    }
    navigate("/invite", { replace: true });
  }, [location.hash, navigate]);

  useEffect(() => {
    if (!token || !incoming) return;
    let canceled = false;
    request("preview", token, { token: incoming })
      .then((data) => { if (!canceled) setPreview(data); })
      .catch((err) => { if (!canceled) setError(err.message); });
    return () => { canceled = true; };
  }, [token, incoming]);

  useEffect(() => {
    if (!token || incoming) return;
    let canceled = false;
    request("mine", token).then((data) => { if (!canceled) setSent(data.invitations || []); }).catch(() => {});
    return () => { canceled = true; };
  }, [token, incoming, message]);

  function change(event) {
    const { name, type, checked, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: type === "checkbox" ? checked : value }));
  }

  async function choosePhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError("");
    setPhotoBusy(true);
    try {
      const photo = await preparePhoto(file);
      setForm((previous) => ({ ...previous, photo, photoPermission: false }));
    } catch (err) { setError(err.message); }
    finally { setPhotoBusy(false); event.target.value = ""; }
  }

  function continueTrial(path) {
    if (!writeInvitationSession(incoming ? { incoming } : { draft: form })) {
      setError("Your browser blocked temporary storage. Enable it before continuing to signup.");
      return;
    }
    navigate(path, { state: { from: { pathname: "/invite" } } });
  }

  async function send(event) {
    event.preventDefault();
    setError(""); setMessage("");
    if (!hasAccess) {
      continueTrial(user ? subscriptionPath : "/register");
      return;
    }
    setBusy(true);
    try {
      const result = await request("send", token, form);
      clearInvitationSession(); setForm(EMPTY); setMessage(result.message);
      trackEvent("player_invitation_sent", { account_type: role });
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function accept(event) {
    event.preventDefault();
    setError(""); setBusy(true);
    try {
      const result = await request("accept", token, {
        token: incoming, requestProfile: profileRequested, applicantCapacity: role === "family" ? "parent_guardian" : "adult_player",
        authorityConsent: guardian, dateOfBirth: birthDate, shareCard, creditConsent: credit,
      });
      clearInvitationSession(); setMessage(result.message);
      trackEvent("player_invitation_accepted", { account_type: role });
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  function reset() {
    clearInvitationSession();
    setIncoming(""); setPreview(null); setError(""); setMessage(""); setForm(EMPTY);
    setProfileRequested(false); setGuardian(false); setCredit(false);
    navigate("/invite", { replace: true });
  }

  return (
    <main className="app-shell invite-player">
      <section className="dashboard-card auth-card">
        <p className="eyebrow">The Prospector</p>
        <h1>{incoming ? "You’re invited" : "Can’t find your player?"}</h1>
        <p>{incoming
          ? "Accept using the email address that received the invitation."
          : "Invite them. Be part of their Genesis. A verified new player may recognize you as their original contributor."}</p>
        <p className="muted">New members must start a 14-day free trial before sending or accepting an invitation. The chosen plan renews monthly unless canceled before the trial ends. <Link to="/pricing">View pricing</Link>.</p>
        {authLoading ? <p role="status">Checking account access…</p> : incoming ? (
          message ? <><p className="success-text" role="status">{message}</p><Link className="button-link" to="/dashboard">Open dashboard</Link></> : (
            <>
              {preview && <p><strong>{preview.playerName}</strong> — invited by {preview.inviterName}</p>}
              {!user ? <div className="invite-actions">
                <button className="button-link" type="button" onClick={() => continueTrial("/register")}>Start your 14-day trial</button>
                <button className="button-link secondary" type="button" onClick={() => continueTrial("/login")}>Already registered? Sign in</button>
              </div> : !preview ? <p className="muted">Checking your invitation…</p> : !hasAccess ? (
                <button className="button-link" type="button" onClick={() => continueTrial(subscriptionPath)}>Activate your membership</button>
              ) : (
                <form className="auth-form" onSubmit={accept}>
                  {mayClaim && !preview.accepted && <>
                    <label className="invite-check"><input type="checkbox" checked={profileRequested} onChange={e => setProfileRequested(e.target.checked)} /> Request a new player profile for verification</label>
                    {profileRequested && <>
                      <label className="invite-check"><input required type="checkbox" checked={guardian} onChange={e => setGuardian(e.target.checked)} /> {role === "family" ? "I am the athlete’s legal parent/guardian and authorize independent verification." : "I am the athlete, age 19 or older, and authorize independent verification."}</label>
                      <label>Athlete’s birth date (private)<input className="scout-input" required type="date" value={birthDate} onChange={e => setBirthDate(e.target.value)} /></label>
                      <p className="muted">Players under 19 need a Family account managed by their legal parent or guardian. The new card is private by default.</p>
                      <label className="invite-check"><input type="checkbox" checked={shareCard} onChange={e => setShareCard(e.target.checked)} /> After verification, allow active members to find the limited card (name, team, league, position and consented Genesis credit; no photo or exact birth date).</label>
                      {preview.creditRequested && <label className="invite-check"><input type="checkbox" checked={credit} onChange={e => setCredit(e.target.checked)} /> Recognize the inviter’s name on the verified player card.</label>}
                    </>}
                  </>}
                  <button className="button-link" disabled={busy} type="submit">{busy ? "Accepting…" : "Accept invitation"}</button>
                </form>
              )}
            </>
          )
        ) : (
          <form className="auth-form" onSubmit={send}>
            <label>Player’s name<input className="scout-input" name="playerName" value={form.playerName} onChange={change} required minLength={2} maxLength={100} /></label>
            <label>Recipient’s email<input className="scout-input" name="recipientEmail" type="email" value={form.recipientEmail} onChange={change} required maxLength={254} /></label>
            <p className="muted">For a minor, use the parent or guardian’s email, not the child’s.</p>
            <label>Optional player photo<input className="scout-input" type="file" accept="image/jpeg,image/png" onChange={choosePhoto} disabled={photoBusy || busy} /></label>
            {photoBusy && <p role="status">Preparing photo…</p>}
            {form.photo && <>
              <img className="invite-photo" src={"data:" + form.photo.type + ";base64," + form.photo.base64} alt="Selected invitation attachment" />
              <button className="button-link secondary" type="button" onClick={() => setForm(p => ({ ...p, photo: null, photoPermission: false }))}>Remove photo</button>
              <label className="invite-check"><input type="checkbox" name="photoPermission" checked={form.photoPermission} onChange={change} required /> I have permission to share this photo privately with the recipient. It will not be published on a card.</label>
            </>}
            <label className="invite-check"><input type="checkbox" name="permission" checked={form.permission} onChange={change} required /> The recipient expects this invitation or has given me permission to send it.</label>
            <label className="invite-check"><input type="checkbox" name="creditRequested" checked={form.creditRequested} onChange={change} /> Request contributor recognition with the recipient’s consent.</label>
            <button className="button-link" disabled={busy || photoBusy} type="submit">{busy ? "Sending…" : hasAccess ? "Send invitation" : user ? "Continue to trial" : "Prepare invitation & start trial"}</button>
            {!user && <button className="button-link secondary" type="button" onClick={() => continueTrial("/login")}>Already a member? Sign in</button>}
          </form>
        )}
        {error && <p className="error-text" role="alert">{error}</p>}
        {!incoming && message && <p className="success-text" role="status">{message}</p>}
        {incoming ? <button className="button-link secondary" onClick={reset} type="button">Leave invitation</button> : <div className="invite-actions"><button className="button-link secondary" onClick={reset} type="button">Clear draft</button><Link to="/">Return home</Link></div>}
      </section>
      {!incoming && user && sent.length > 0 && (
        <section className="dashboard-card invite-history">
          <h2>Your invitations</h2>
          <ul>{sent.map(item => <li key={item._id}><strong>{item.playerName}</strong><span>{item.recipientEmail}</span><span>{item.status === "sent" && new Date(item.expiresAt) <= new Date() ? "expired" : item.status}</span></li>)}</ul>
        </section>
      )}
    </main>
  );
}
