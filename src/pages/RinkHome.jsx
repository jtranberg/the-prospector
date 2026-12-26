import { useRef } from "react";
import { Link } from "react-router-dom";
import { linkLabels, publicSeoPages } from "../lib/publicSeo.mjs";
import ProductTestimonials from "../components/common/ProductTestimonials";
import ReadingPath from "../components/common/ReadingPath";
import "./RinkHome.css";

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
    "Compare prospects and build a watch list before you head to the rink.",
    "Explore scouting plans",
  ],
  [
    "media",
    "Media",
    "Behind the mic.",
    "Research a player’s path through the leagues. Build a podcast brief and take your next interview beyond the box score.",
    "Explore media plans",
  ],
];

function Brand() {
  return (
    <Link to="/" className="rh-brand">
      <img className="rh-avatar" src="/rink/prospector-180.png" width="46" height="46" alt="" />
      The Prospector
    </Link>
  );
}

export default function RinkHome({ onClassic }) {
  const finder = useRef(null);
  const sample = useRef(null);
  return (
    <main className="rink-home">
      <header className="rh-hero">
        <img
          className="rh-photo"
          src="/rink/hero.webp"
          alt="Number 17 celebrates a goal with his dad through the glass."
        />
        <nav aria-label="Main">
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
        <div className="rh-lead">
          <h1>
            Your player.
            <br />
            <em>Your play.</em>
          </h1>
          <p>Every player has a story. Follow theirs.</p>
          <button
            className="rh-find"
            type="button"
            onClick={() => finder.current.showModal()}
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
          </button>
          <small>261,000+ prospects &nbsp; / &nbsp; 109 countries</small>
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
          <button
            type="button"
            className="rh-link"
            onClick={() => sample.current.showModal()}
          >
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
        <h2 id="intelligence">
          Global Hockey Scouting and Player Intelligence
        </h2>
        <p>{publicSeoPages["/"].definition}</p>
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
        <button
          className="rh-link"
          type="button"
          onClick={() => {
            finder.current.close();
            sample.current.showModal();
          }}
        >
          Preview Eli’s card →
        </button>
      </dialog>
      <dialog ref={sample} aria-labelledby="rh-name">
        <form method="dialog">
          <button aria-label="Close">×</button>
        </form>
        <small>Fictional sample card</small>
        <h2 id="rh-name">Eli Mercer #17</h2>
        <img
          src="/rink/player.webp"
          alt="Eli in a navy number 17 jersey"
          loading="lazy"
        />
        <p>Victoria Breakers · Centre · Shoots left</p>
        <strong>
          2025–26 &nbsp; / &nbsp; 42 games · 19 goals · 27 assists
        </strong>
        <Link className="rh-action" to="/register">
          Create a player account →
        </Link>
      </dialog>
    </main>
  );
}
