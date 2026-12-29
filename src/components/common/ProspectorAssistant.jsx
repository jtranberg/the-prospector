import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { X, Send, RotateCcw } from "lucide-react";
import {
  ORACLE_NAME,
  assistantAccess,
  assistantGreeting,
  getAssistantReply,
  ASSISTANT_MAX_MESSAGE,
  ASSISTANT_HISTORY_LIMIT,
} from "../../lib/prospectorAssistant.js";
import { parseLeaderboardQuestion, googleTriviaUrl, LEADERBOARD_QUESTIONS, LEADERBOARD_METRICS } from "../../lib/assistantLeaderboards.js";
import "./ProspectorAssistant.css";

const ORACLE_PORTRAIT = "/rink/oracle-of-prospects.webp";
const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5050";
const redirectText = "Please keep questions related to hockey, athlete statistics or The Prospector.";
const statisticHelp = () => LEADERBOARD_QUESTIONS.slice(0, 6);

function formatValue(metric, value) {
  if (!Number.isFinite(value)) return "—";
  if (metric === "svp") return value.toFixed(2) + "%";
  if (metric === "ppg" || metric === "gaa") return value.toFixed(2);
  return value.toLocaleString("en-CA");
}

function Leaderboard({ result, onNavigate }) {
  return (
    <div className="prospector-assistant-leaderboard">
      {result.rows.map((row, index) => (
        <div className="prospector-assistant-rank" key={row.profileId + ":" + index}>
          <span className="prospector-assistant-rank-number">{index + 1}</span>
          <div className="prospector-assistant-rank-player">
            {/^[0-9]{1,20}$/.test(row.profileId) ? (
              <Link to={`/prospects/${encodeURIComponent(row.profileId)}`} onClick={onNavigate}>{row.name}</Link>
            ) : <strong>{row.name}</strong>}
            <small>{[row.team, row.league, row.season].filter(Boolean).join(" · ") || "Season or league unavailable"}</small>
            <small>{Number.isFinite(row.games) ? `${row.games} GP` : "Games unavailable"}</small>
          </div>
          <strong className="prospector-assistant-rank-value">{formatValue(result.metric, row.value)}</strong>
        </div>
      ))}
    </div>
  );
}

export default function ProspectorAssistant({ user, token, isAuthenticated }) {
  const access = assistantAccess(user, isAuthenticated);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState(() => [
    { id: 0, from: "assistant", ...assistantGreeting(access) },
  ]);
  const sequence = useRef(1);
  const requestRef = useRef(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => () => requestRef.current?.abort(), []);
  useEffect(() => {
    if (!access.member) {
      requestRef.current?.abort();
      requestRef.current = null;
      setBusy(false);
      // Remove any earlier member-only result if membership is lost.
      setMessages((current) => current.filter((item) => !item.leaderboard));
    }
  }, [access.member]);
  const launcherRef = useRef(null);
  const inputRef = useRef(null);
  const logRef = useRef(null);
  const panelId = useId();
  const titleId = useId();

  const lastReply = [...messages].reverse().find((message) => message.from === "assistant");

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    function handleEscape(event) {
      if (event.key !== "Escape") return;
      setOpen(false);
      launcherRef.current?.focus();
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [open]);

  useEffect(() => {
    if (open && logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [open, messages]);

  function close() {
    setOpen(false);
    launcherRef.current?.focus();
  }

  function clearChat() {
    requestRef.current?.abort();
    requestRef.current = null;
    setBusy(false);
    setDraft("");
    setMessages([{ id: sequence.current++, from: "assistant", ...assistantGreeting(access) }]);
    inputRef.current?.focus();
  }

  async function send(question) {
    const text = question.trim();
    if (!text || text.length > ASSISTANT_MAX_MESSAGE || requestRef.current) return;
    const parsed = parseLeaderboardQuestion(text);
    const userText = parsed?.type === "unsafe" ? "[Unsupported message]" : text;
    const userMessage = { id: sequence.current++, from: "user", text: userText };
    setMessages((current) => [...current, userMessage].slice(-ASSISTANT_HISTORY_LIMIT));
    setDraft("");
    inputRef.current?.focus();

    function append(reply) {
      const message = { id: sequence.current++, from: "assistant", ...reply };
      setMessages((current) => [...current, message].slice(-ASSISTANT_HISTORY_LIMIT));
    }
    if (parsed?.type === "unsafe") {
      append({ text: "Please refrain from sending code or scripts. " + redirectText, suggestions: statisticHelp() });
      return;
    }
    if (parsed?.type === "trivia") {
      append({ text: "Stitches are not a recorded athlete statistic here. You can research this hockey trivia externally. Google will receive the displayed search terms only if you open the link.", external: { label: "Research hockey stitches on Google", href: googleTriviaUrl(parsed.query) } });
      return;
    }
    if (parsed?.type === "scope") {
      append({ text: "Please ask for one supported metric and, optionally, a supported league and explicit season (for example, Most goals in NHL 2025-2026). I cannot rank career totals or unsupported filters.", suggestions: statisticHelp() });
      return;
    }
    if (parsed?.type !== "leaderboard") {
      append(getAssistantReply(text, access, lastReply));
      return;
    }
    if (!access.member || !token) {
      append({ text: "Live statistical leaderboards are available to signed-in members with active access.", links: [{ label: access.signedIn ? "Manage membership" : "Sign in", to: access.signedIn ? "/billing" : "/login" }] });
      return;
    }
    const controller = new AbortController();
    requestRef.current = controller;
    setBusy(true);
    try {
      const { metric, league, season, limit } = parsed;
      const response = await fetch(`${API_BASE}/api/assistant/leaderboard`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ metric, league, season, limit }),
        signal: controller.signal,
      });
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) {
        append({ text: response.status === 401 ? "Your sign-in has expired. Please sign in again."
          : response.status === 403 ? "Your membership does not currently allow this request."
          : response.status === 429 ? "The statistics service is busy. Please try again shortly."
          : "The statistics service is unavailable. Please try again shortly.", suggestions: statisticHelp() });
        return;
      }
      if (!Object.hasOwn(LEADERBOARD_METRICS, result.metric) || !Array.isArray(result.rows)) throw new Error("Invalid response");
      const scope = [result.league, result.season].filter(Boolean).join(" · ") || "All stored leagues and seasons";
      append({
        text: `${result.label} leaders — ${scope}\n${result.scope}\n${result.sample}` +
          (result.rows.length ? "" : "\nNo eligible records found for this selection."),
        leaderboard: result,
        suggestions: statisticHelp(),
      });
    } catch (error) {
      if (!controller.signal.aborted) append({ text: "The statistics service is unavailable. Please try again shortly." });
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <aside className="prospector-assistant" aria-label={ORACLE_NAME}>
      {open && (
        <section className="prospector-assistant-panel" id={panelId} role="dialog" aria-labelledby={titleId}>
          <header className="prospector-assistant-header">
            <img className="prospector-assistant-avatar" src={ORACLE_PORTRAIT} alt="" width={48} height={48} />
            <div className="prospector-assistant-heading">
              <h2 id={titleId}>{ORACLE_NAME}</h2>
              <p>{access.member ? "Hockey intelligence · Member" : "Guided support · Hockey"}</p>
            </div>
            <button type="button" className="prospector-assistant-icon" onClick={clearChat} aria-label="Clear conversation" title="Clear conversation"><RotateCcw size={19} /></button>
            <button type="button" className="prospector-assistant-icon" onClick={close} aria-label="Close Oracle" title="Close Oracle"><X size={21} /></button>
          </header>
          <div className="prospector-assistant-log" ref={logRef} role="log" aria-live="polite" aria-relevant="additions" aria-label="Conversation">
            {messages.map((message) => (
              <div key={message.id} className={`prospector-assistant-message prospector-assistant-${message.from}`}>
                <span className="prospector-assistant-sender">{message.from === "user" ? "You" : "Oracle"}</span>
                <p>{message.text}</p>
                {message.leaderboard && <Leaderboard result={message.leaderboard} onNavigate={() => setOpen(false)} />}
                {message.external?.href && <div className="prospector-assistant-links">
                  <a href={message.external.href} target="_blank" rel="noopener noreferrer">{message.external.label} ↗</a>
                </div>}
                {message.links?.length > 0 && (
                  <div className="prospector-assistant-links">
                    {message.links.map(({ label, to }, index) => (
                      <Link key={`${to}:${index}`} to={to} onClick={() => setOpen(false)}>{label}</Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {busy && <p role="status">Reading stored statistics…</p>}
            {!busy && lastReply?.suggestions?.length > 0 && (
              <div className="prospector-assistant-suggestions" aria-label="Suggested questions">
                {lastReply.suggestions.map((question) => (
                  <button type="button" key={question} onClick={() => send(question)}>{question}</button>
                ))}
              </div>
            )}
          </div>
          <footer className="prospector-assistant-footer">
            <form className="prospector-assistant-form" onSubmit={(event) => { event.preventDefault(); send(draft); }}>
              <label className="prospector-assistant-sr-only" htmlFor={`${panelId}-question`}>Ask a question</label>
              <input ref={inputRef} id={`${panelId}-question`} value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={ASSISTANT_MAX_MESSAGE} disabled={busy} placeholder="Ask the Oracle…"
                autoComplete="off" autoCorrect="off" spellCheck={false} />
              <button type="submit" disabled={busy || !draft.trim()} aria-label="Send question"><Send size={19} /></button>
            </form>
            <p>Product and stored-stat answers. Please do not share passwords, payment details or private player information.</p>
          </footer>
        </section>
      )}
      <button ref={launcherRef} className="prospector-assistant-launcher" type="button"
        aria-expanded={open} aria-controls={open ? panelId : undefined}
        onClick={() => setOpen((current) => !current)}>
        {open ? <X size={20} aria-hidden="true" /> : <img className="prospector-assistant-launcher-avatar" src={ORACLE_PORTRAIT} alt="" width={34} height={34} />}
        <span>{open ? "Close Oracle" : "Ask the Oracle"}</span>
      </button>
    </aside>
  );
}
