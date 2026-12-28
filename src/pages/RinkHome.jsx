import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { linkLabels, publicSeoPages } from "../lib/publicSeo.mjs";
import ProductTestimonials from "../components/common/ProductTestimonials";
import ReadingPath from "../components/common/ReadingPath";
import "./RinkHome.css";
import ProspectCard from "../components/ProspectCard";
import { getProspectScore } from "../lib/prospectScoring";

// Local example only. No account, API lookup or real player identifier.
const examplePlayer = {
  name: "Eli Mercer",
  team: "Victoria Breakers",
  position: "C",
  league: "Pacific Junior League",
  leagueLevel: "Junior",
  leagueType: "Junior A",
  teamCountry: "Canada",
  nationality: "Canada",
  placeOfBirth: "Victoria, BC",
  season: "2025–26",
  games: 42,
  goals: 19,
  assists: 27,
  points: 46,
  pim: 18,
  plusMinus: 12,
  shoots: "Left",
  jerseyNumber: 17,
  age: 19,
  height: 185,
  weight: 83,
  dateOfBirth: "2007-03-17",
  yearOfBirth: 2007,
  gameStatus: "Active",
  upside: "Elite",
  imageUrl: "/rink/player.webp",
};

const stories = [
  [
    "family",
    "Families",
    "In their corner.",
    "Follow their progress from the first shift to the next big game. Share their player card with the people cheering from home.",
    "Explore family plans",
  ],
  [
    "scout",
    "Scouts",
    "Who’s next?",
    "Research a player’s path through the leagues and explore the latest Google search results. Compare prospects, record scouting notes and build your watch list.",
    "Explore scouting plans",
  ],
  [
    "media",
    "Media",
    "Behind the shot.",
    "Get your shot seen! Document player careers with credited photography, interviews and articles. Prepare for your next podcast or broadcast with player briefs.",
    "Explore media plans",
  ],
];

function Brand() {
  return (
    <Link to="/" className="rh-brand">
      <img
        className="rh-avatar"
        src="/rink/prospector-180.png"
        width="46"
        height="46"
        alt=""
      />
      The Prospector
    </Link>
  );
}

export default function RinkHome({ onClassic, counts, initialMarkup = false }) {
  const FindControl = initialMarkup ? "a" : "button";
  const home = useRef(null);
  const nav = useRef(null);
  const finder = useRef(null);
  const sample = useRef(null);
  const [preview, setPreview] = useState(false);
  useEffect(() => {
    const root = home.current;
    const navbar = nav.current;
    if (!root || !navbar) return;
    const update = () => {
      root.style.setProperty("--rh-nav-height", `${navbar.offsetHeight}px`);
    };
    update();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(update);
      observer.observe(navbar);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  function openSample() {
    setPreview(true);
    sample.current.showModal();
    sample.current.scrollTop = 0;
  }
  return (
    <main className="rink-home" ref={home}>
      <nav ref={nav} aria-label="Main">
        <Brand />
        <div className="rh-roles">
          <a href="#players">Players</a>
          <a href="#family">Families</a>
          <a href="#fans">Fans</a>
          <a href="#scout">Scouts</a>
          <a href="#media">Media</a>
        </div>
        <Link to="/pricing">Pricing</Link>
        <Link to="/login">Sign in</Link>
      </nav>
      <header className="rh-hero">
        <img
          className="rh-photo"
          src="/rink/hero.webp"
          fetchPriority="high"
          alt="Number 17 celebrates a goal with his dad through the glass."
        />
        <div className="rh-lead">
          <h1>
            Your player.
            <br />
            <em>Your play.</em>
          </h1>
          <p>Every player has a story. Follow theirs.</p>
          <FindControl
            className="rh-find"
            {...(initialMarkup
              ? { href: "/prospects" }
              : { type: "button", onClick: () => finder.current.showModal() })}
          >
            <svg
              aria-hidden="true"
              width="23"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="10" cy="10" r="7" />
              <path d="m15 15 7 7" />
            </svg>
            Find your player<span aria-hidden="true">→</span>
          </FindControl>
          <Link className="rh-invite" to="/invite">Can’t find your player? Invite them →</Link>
          <small>
            {counts ? (
              <>{counts.total} prospects &nbsp; / &nbsp; {counts.countries} countries</>
            ) : "Hockey prospects worldwide"}
          </small>
        </div>
      </header>

      <section id="players" className="rh-player">
        <div className="rh-card" aria-hidden="true">
          <img src="/rink/player.webp" alt="" loading="lazy" />
          <b>Eli Mercer</b>
          <b>17</b>
        </div>
        <div id="products">
          <small>Players &nbsp; / &nbsp; Player cards</small>
          <h2>
            More than a<br />
            jersey number.
          </h2>
          <p>
            Claim your profile. Show where you’ve played and share your hockey
            card with the people who got you here.
          </p>
          <button type="button" className="rh-link" onClick={openSample}>
            Explore a sample card →
          </button>
          <Link to="/register">Create a player account →</Link>
        </div>
      </section>
      <div id="experiences">
        {stories.map(([id, role, title, copy, action]) => (
          <section className="rh-story" id={id} key={id}>
            <img
              className="rh-photo"
              src={"/rink/" + id + ".webp"}
              loading="lazy"
              alt=""
            />
            <div>
              <small>{role}</small>
              <h2>{title}</h2>
              <p>{copy}</p>
              <Link className="rh-action" to="/pricing">
                {action} →
              </Link>
            </div>
          </section>
        ))}
      </div>
      <section id="fans" className="rh-story">
        <img
          className="rh-photo"
          src="/rink/fans.webp"
          loading="lazy"
          alt="Fans celebrating in the stands in number 17 jerseys."
        />
        <div>
          <small>Fans</small>
          <h2>Follow your favourites.</h2>
          <p>
            Find the next name for your watch list or catch up on the players
            you already cheer for.
          </p>
          <Link className="rh-action" to="/pricing">
            Explore fan plans →
          </Link>
          <a className="rh-stories" href="/blog/">
            Read hockey stories →
          </a>
        </div>
      </section>
      <section id="platform" className="rh-info">
        <img
          className="rh-photo"
          src="/rink/arena.webp"
          loading="lazy"
          alt=""
        />
        <h2 id="intelligence">{publicSeoPages["/"].heading}</h2>
        <p>{publicSeoPages["/"].tagline}</p>
        <p><strong>{publicSeoPages["/"].editorialNote}</strong></p>
        <Link className="rh-action" to="/register">
          Start your 14-day free trial →
        </Link>
        <p>
          Cancel in Billing before the trial ends to avoid a charge. Payments
          are handled by Stripe.{" "}
          <Link to="/pricing">See pricing and terms</Link>.
        </p>
      </section>
      <div className="rh-proof">
        <ProductTestimonials className="usp-section" />
        <ReadingPath path="/" />
      </div>
      <footer id="trust">
        <Brand />
        <div
          role="navigation"
          aria-label="Related pages"
          className="rh-related"
        >
          {publicSeoPages["/"].related.map((url) => (
            <Link
              key={url}
              to={url}
              reloadDocument={
                url.startsWith("/blog/") || url.startsWith("/vs/")
              }
            >
              {linkLabels[url]}
            </Link>
          ))}
        </div>
        <div>
          <Link to="/contact">Contact</Link>
          <Link to="/dashboard">Dashboard</Link>
          <Link to="/release-notes">Release notes</Link>
          <Link to="/responsible-ai">Responsible AI</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/refund-policy">Refunds</Link>
          <Link to="/security">Security</Link>
          <Link to="/accessibility">Accessibility</Link>
          <a href="/vs/elite-prospects">Compare Elite Prospects</a>
          <a href="/vs/rinknet">Compare RinkNet</a>
          <button
            type="button"
            onClick={() => {
              onClassic();
              window.scrollTo(0, 0);
            }}
          >
            Classic view
          </button>
        </div>
        © United Sports Prospects
        {" · "}
        <a href="https://appintelligence.ca" target="_blank" rel="noreferrer">
          Powered by App Intelligence.ca
        </a>
      </footer>
      <dialog ref={finder} aria-labelledby="rh-lookup">
        <form method="dialog">
          <button aria-label="Close">×</button>
        </form>
        <h2 id="rh-lookup">Find your player</h2>
        <p>
          Player search requires an active trial or subscription. Sign in to
          search by name, or preview a fictional player card here.
        </p>
        <Link className="rh-action" to="/prospects">
          Open player database →
        </Link>
        <Link to="/register">Start a 14-day trial →</Link>
        <Link to="/invite">Can’t find your player? Invite them →</Link>
        <button
          className="rh-link"
          type="button"
          onClick={() => {
            finder.current.close();
            openSample();
          }}
        >
          Preview Eli’s card →
        </button>
      </dialog>
      <dialog
        className="rh-sample"
        ref={sample}
        aria-labelledby="rh-name"
        onClose={() => setPreview(false)}
      >
        <form method="dialog">
          <span id="rh-name">Fictional sample · Eli Mercer #17</span>
          <button type="submit" aria-label="Close sample card">
            ×
          </button>
        </form>
        {preview && (
          <ProspectCard
            isSample
            player={examplePlayer}
            getProspectScore={getProspectScore}
            cardMode="PLAYER"
            showScoutIntel={false}
            showPodcastBrief={false}
            showGoogle={false}
            showEnrich={false}
          />
        )}
        <Link className="rh-action" to="/register">
          Create a player account →
        </Link>
      </dialog>
    </main>
  );
}
