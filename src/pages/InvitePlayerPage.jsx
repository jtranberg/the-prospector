import { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { readInvitationSession, writeInvitationSession, clearInvitationSession, invitationTokenFromHash, invitationRoleFromHash, invitationRoleHint, INVITATION_ROLE_LABELS } from "../lib/invitationSession";
import { invitationContent, PROSPECTOR_INTRO } from "../lib/invitationContent";
import { trackEvent } from "../lib/analytics";
import "./InvitePlayerPage.css";

const API = import.meta.env.VITE_API_BASE_URL || "http://localhost:5050";
const ROLES = new Set(["scout", "player", "family", "media", "fan"]);
const ROLE_CHOICES = [
  { value: "PLAYER", title: "Adult Player", detail: "Athlete, age 19 or older", image: "player" },
  { value: "YOUTH_PLAYER", title: "Youth Player", detail: "Under 19 — invite their parent or guardian", image: "family" },
  { value: "FAMILY", title: "Parent / Family", detail: "Parents, guardians and young athletes", image: "family" },
  { value: "SCOUT", title: "Coach / Scout", detail: "Discover and follow talent", image: "scout" },
  { value: "FAN", title: "Fan", detail: "Follow your favourite players", image: "fans" },
  { value: "MEDIA", title: "Media", detail: "Tell the stories behind the game", image: "media" },
];
const STEPS = ["Choose recipient", "Invitation details", "Review & send"];
const EMPTY = { playerName: "", recipientEmail: "", recipientRole: "", permission: false, guardianRecipient: false, creditRequested: true, photo: null, photoPermission: false };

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
  const [recipientRole, setRecipientRole] = useState(() => invitationRoleFromHash(location.hash) || invitationRoleHint(initial?.recipientRole));
  const [form, setForm] = useState(() => ({ ...EMPTY, ...initial?.draft }));
  const [step, setStep] = useState(() => invitationRoleHint(initial?.draft?.recipientRole)
    ? (initial.draft.playerName && initial.draft.recipientEmail ? 3 : 2) : 1);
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
  const incomingContent = invitationContent(user ? preview?.recipientRole : recipientRole);
  const draftContent = invitationContent(form.recipientRole);
  const youthIncoming = (user ? preview?.recipientRole : recipientRole) === "YOUTH_PLAYER";
  const youthDraft = form.recipientRole === "YOUTH_PLAYER";
  const mayClaim = ["player", "family"].includes(role);

  useEffect(() => {
    const raw = invitationTokenFromHash(location.hash);
    if (!raw) return;
    const suggestedRole = invitationRoleFromHash(location.hash);
    // Synchronize an externally supplied fragment (including links opened while
    // already on /invite). Do not clear it before the session is saved.
    let canceled = false;
    queueMicrotask(() => {
      if (canceled) return;
      setIncoming(raw);
      setRecipientRole(suggestedRole);
      setPreview(null);
      setError("");
      setMessage("");
      if (writeInvitationSession({ incoming: raw, recipientRole: suggestedRole })) {
        navigate("/invite", { replace: true });
      }
    });
    return () => { canceled = true; };
  }, [location.hash, navigate]);

  useEffect(() => {
    if (!token || !incoming) return;
    let canceled = false;
    queueMicrotask(() => {
      if (!canceled) { setPreview(null); setError(""); }
    });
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
    if (youthDraft) return;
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
    if (!writeInvitationSession(incoming ? { incoming, recipientRole: invitationRoleHint(preview?.recipientRole || recipientRole) } : { draft: form })) {
      setError("Your browser blocked temporary storage. Enable it before continuing to signup.");
      return;
    }
    navigate(path, { state: { from: { pathname: "/invite" } } });
  }

  async function send(event) {
    event.preventDefault();
    setError(""); setMessage("");
    if (step === 1) return;
    if (step === 2) {
      if (!form.playerName.trim() || form.playerName.trim().length < 2) {
        setError("Enter the player’s name."); return;
      }
      setStep(3); return;
    }
    if (!invitationRoleHint(form.recipientRole)) { setStep(1); return; }
    if (youthDraft && (!form.guardianRecipient || form.photo)) {
      setError("Confirm the guardian’s email and remove any player photo."); return;
    }
    if (!hasAccess) {
      continueTrial(user ? subscriptionPath : "/register");
      return;
    }
    setBusy(true);
    try {
      const result = await request("send", token, form);
      clearInvitationSession(); setForm(EMPTY); setStep(1); setMessage(result.message);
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
    setIncoming(""); setRecipientRole(""); setPreview(null); setError(""); setMessage(""); setForm(EMPTY);
    setProfileRequested(false); setGuardian(false); setCredit(false); setBirthDate(""); setShareCard(false); setStep(1);
    navigate("/invite", { replace: true });
  }

  return (
    <main className="app-shell invite-player">
      <section className="dashboard-card auth-card">
        <header className="invite-hero" style={incoming ? { "--invite-hero-image": `url("/rink/${incomingContent.image}.webp")` } : undefined}>
          <div className="invite-hero-copy">
            <p className="invite-brand"><img src="/rink/prospector-64.png" alt="" /> The Prospector</p>
            <h1>{incoming ? incomingContent.headline : "Can’t find your player?"}</h1>
            <p className="invite-tagline">{incoming ? incomingContent.tagline : "Invite them. Be part of their Genesis."}</p>
          </div>
        </header>
        <div className="invite-content">
        <p className="invite-intro">{incoming
          ? incomingContent.description + " Accept using the email address that received the invitation."
          : "Bring a player, family, coach, fan or media member into the hockey community. With consent, you could be recognized on a verified player’s Genesis Card."}</p>
        {incoming && <p className="invite-platform-intro">{PROSPECTOR_INTRO}</p>}
        {authLoading ? <p role="status">Checking account access…</p> : incoming ? (
          message ? <><p className="success-text" role="status">{message}</p><Link className="button-link" to="/dashboard">Open dashboard</Link></> : (
            <>
              {preview && <p><strong>{preview.playerName}</strong> — invited by {preview.inviterName}</p>}
              {(!user ? recipientRole : preview?.recipientRole) && <p className="muted">Suggested membership: <strong>{INVITATION_ROLE_LABELS[!user ? recipientRole : preview.recipientRole]}</strong>. {youthIncoming ? "A parent or legal guardian must use a Family Hub to accept." : user ? "Your existing account and membership permissions still apply." : "You can change this during registration."}</p>}
              {!user ? <div className="invite-actions">
                <button className="button-link" type="button" onClick={() => continueTrial("/register")}>Start your 14-day trial</button>
                <button className="button-link secondary" type="button" onClick={() => continueTrial("/login")}>Already registered? Sign in</button>
              </div> : !preview ? (error ? null : <p className="muted">Checking your invitation…</p>) : youthIncoming && role !== "family" ? (
                <p role="alert">This youth invitation requires a Family account managed by the athlete’s legal parent or guardian. Sign out and sign in with the invited guardian’s Family account.</p>
              ) : !hasAccess ? (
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
        ) : message ? (
          <div className="invite-success" role="status">
            <span className="invite-success-mark" aria-hidden="true">✓</span>
            <h2>Invitation sent</h2>
            <p>Track its status below. Your invitation is linked to your member account.</p>
            <button className="button-link" type="button" onClick={reset}>Send another invitation</button>
          </div>
        ) : (
          <form className="auth-form invite-wizard" onSubmit={send}>
            <ol className="invite-steps" aria-label="Invitation progress">
              {STEPS.map((label, index) => <li key={label} aria-current={step === index + 1 ? "step" : undefined} className={step >= index + 1 ? "is-current" : ""}><span>{step > index + 1 ? "✓" : index + 1}</span>{label}</li>)}
            </ol>
            {step === 1 && <>
              <h2>Who are you inviting?</h2>
              <div className="invite-role-grid">
                {ROLE_CHOICES.map(choice => <button key={choice.value} type="button" className="invite-role-choice" onClick={() => { setForm(p => ({ ...p, recipientRole: choice.value, guardianRecipient: false, ...(choice.value === "YOUTH_PLAYER" ? { photo: null, photoPermission: false } : {}) })); setError(""); setStep(2); }}>
                  <img src={"/rink/" + choice.image + ".webp"} alt="" />
                  <span><strong>{choice.title}</strong><small>{choice.detail}</small></span>
                  <span className="invite-arrow" aria-hidden="true">›</span>
                </button>)}
              </div>
              <p className="invite-note">Your own membership can be different from the recipient’s.</p>
            </>}
            {step === 2 && <>
              <h2>Make it personal</h2>
              <p className="invite-note">Inviting: <strong>{INVITATION_ROLE_LABELS[form.recipientRole]}</strong></p>
              <label>Player’s name<input autoComplete="off" className="scout-input" name="playerName" value={form.playerName} onChange={change} required minLength={2} maxLength={100} placeholder="First and last name" /></label>
              <label>{youthDraft ? "Parent or legal guardian’s email" : "Recipient’s email"}<input className="scout-input" name="recipientEmail" type="email" value={form.recipientEmail} onChange={change} required maxLength={254} placeholder="name@example.com" /></label>
              <p className="invite-note">For a player under 19, choose Youth Player and use the parent or legal guardian’s email.</p>
              {youthDraft ? <p className="invite-note">Youth player invitations do not include photos. A guardian can manage the athlete’s profile after verification.</p> : <>
              <label>Player photo (optional)<input className="scout-input" type="file" accept="image/jpeg,image/png" onChange={choosePhoto} disabled={photoBusy || busy} /></label>
              {photoBusy && <p role="status">Preparing photo…</p>}
              {form.photo && <>
                <img className="invite-photo" src={"data:" + form.photo.type + ";base64," + form.photo.base64} alt="Selected invitation attachment" />
                <button className="button-link secondary" type="button" onClick={() => setForm(p => ({ ...p, photo: null, photoPermission: false }))}>Remove photo</button>
                <label className="invite-check"><input type="checkbox" name="photoPermission" checked={form.photoPermission} onChange={change} required /> I have permission to share this photo privately with the recipient. It will not be published on a card.</label>
              </>}
              </>}
              {youthDraft && <label className="invite-check"><input type="checkbox" name="guardianRecipient" checked={form.guardianRecipient} onChange={change} required /> I confirm that this is the parent or legal guardian’s email, not the youth player’s.</label>}
              <div className="invite-action-row"><button className="button-link secondary" type="button" onClick={() => { setError(""); setStep(1); }}>Back</button><button className="button-link" type="submit" disabled={photoBusy}>Review invitation →</button></div>
            </>}
            {step === 3 && <>
              <h2>Ready to invite?</h2>
              <div className="invite-email-preview">
                <img src={"/rink/" + draftContent.image + ".webp"} alt="" />
                <div><p className="invite-preview-label">Recipient’s invitation</p><h3>{draftContent.headline}</h3><p>{draftContent.tagline}</p></div>
              </div>
              <div className="invite-review">
                <dl><div><dt>Inviting</dt><dd>{INVITATION_ROLE_LABELS[form.recipientRole]}</dd></div><div><dt>Player</dt><dd>{form.playerName}</dd></div><div><dt>{youthDraft ? "Parent / guardian email" : "To"}</dt><dd>{form.recipientEmail}</dd></div></dl>
                {form.photo && <img className="invite-photo" src={"data:" + form.photo.type + ";base64," + form.photo.base64} alt="Selected private photo attachment" />}
              </div>
              {youthDraft && <label className="invite-check"><input type="checkbox" name="guardianRecipient" checked={form.guardianRecipient} onChange={change} required /> Confirm this invitation goes to the parent or legal guardian, not the youth player.</label>}
              <label className="invite-check"><input type="checkbox" name="creditRequested" checked={form.creditRequested} onChange={change} /> Request Genesis contributor recognition, subject to the recipient’s consent and player verification.</label>
              <label className="invite-check"><input type="checkbox" name="permission" checked={form.permission} onChange={change} required /> I have permission to email this invitation to the recipient.</label>
              <p className="invite-note">No permission yet? Share the public website or flyer in person instead.</p>
              {!hasAccess && <div className="invite-trial"><strong>14 days free for new members</strong><p>{user ? "Activate your own membership first." : "Create your own account first."} Your draft stays in this tab during signup and checkout. Return here to review and send with your member ID.</p></div>}
              <div className="invite-action-row"><button className="button-link secondary" type="button" disabled={busy} onClick={() => { setError(""); setStep(2); }}>Edit details</button><button className="button-link" disabled={busy || photoBusy} type="submit">{busy ? "Sending…" : hasAccess ? "Send invitation" : "Start my 14-day trial"}</button></div>
              {!user && <button className="button-link secondary" type="button" onClick={e => { if (e.currentTarget.form.reportValidity()) continueTrial("/login"); }}>Already a member? Sign in</button>}
            </>}
          </form>
        )}
        {error && <p className="error-text" role="alert">{error}</p>}
        <p className="invite-terms">New members must activate a 14-day trial before sending or accepting an invitation. Plans renew monthly unless canceled before the trial ends. <Link to="/pricing">View pricing</Link>.</p>
        {incoming ? <button className="button-link secondary" onClick={reset} disabled={busy} type="button">Leave invitation</button> : <div className="invite-actions"><button className="button-link secondary" onClick={reset} disabled={busy || photoBusy} type="button">Clear draft</button><Link to="/">Return home</Link></div>}
        </div>
      </section>
      {!incoming && user && sent.length > 0 && (
        <section className="dashboard-card invite-history">
          <h2>Your invitations</h2>
          <ul>{sent.map(item => <li key={item._id}><strong>{item.playerName}</strong><span>{item.recipientEmail}</span>{item.recipientRole && <span>{INVITATION_ROLE_LABELS[item.recipientRole]}</span>}<span>{item.status === "sent" && new Date(item.expiresAt) <= new Date() ? "expired" : item.status}</span></li>)}</ul>
        </section>
      )}
    </main>
  );
}
