import { usePublicCounts } from "../lib/usePublicCounts";
import RinkHome from "./RinkHome";
import ReadingPath from "../components/common/ReadingPath";
import { publicSeoPages } from "../lib/publicSeo.mjs";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import ProductTestimonials from "../components/common/ProductTestimonials";
import { useSubscriptionOffers } from "../lib/useSubscriptionOffers";

import "./LandingPage.css";
import "./LandingPage.conversion.css";
import "./LandingPage.trust-proof.css";
import sportsCss from "./LandingPage.sports.css?inline";
import "./LandingPage.workflow.css";

const representedCountries = [
  ["🇨🇦", "Canada"],
  ["🇺🇸", "United States"],
  ["🇸🇪", "Sweden"],
  ["🇫🇮", "Finland"],
  ["🇨🇿", "Czechia"],
];

const intelligenceFeatures = [
  {
    number: "01",
    title: "Find hockey prospects",
    description:
      "Search the global prospect database and add players to your watch list.",
  },
  {
    number: "02",
    title: "Compare player performance",
    description:
      "Review stats, career history, and scouting context side by side.",
  },
  {
    number: "03",
    title: "Create a player card",
    description:
      "Add a photo or write about a game or milestone on a player card.",
  },
  {
    number: "04",
    title: "Save and share player cards",
    description:
      "Save cards you want to revisit and share them with others.",
  },
];

const audiences = [
  "Players",
  "Families",
  "Fans",
  "Media and Broadcasters",
  "Professional Scouts",
  "Scouts at hockey teams",
  "Recruiters and Agencies",
  "Player Development Staff",
];

const trustLinks = [
  {
    label: "Trust Center",
    to: "/trust",
  },
  {
    label: "Privacy",
    to: "/privacy",
  },
  {
    label: "Security",
    to: "/security",
  },
  {
    label: "Responsible AI",
    to: "/responsible-ai",
  },
  {
    label: "Data Sources",
    to: "/data-sources",
  },
  {
    label: "Accessibility",
    to: "/accessibility",
  },
];

export default function LandingPage() {
  useSubscriptionOffers();
  const [classic, setClassic] = useState(false);
  const counts = usePublicCounts();
  if (!classic) return <RinkHome counts={counts} onClassic={() => setClassic(true)} />;
  return <OriginalLanding counts={counts} />;
}

function OriginalLanding({ counts }) {
  const prospectCount = counts?.total ?? "—";
  const countryCount = counts?.countries ?? "—";
  const platformStats = [
    {
      value: prospectCount,
      label: "Hockey Prospect Records",
    },
    {
      value: countryCount,
      label: "Countries Represented",
    },
    {
      value: "5",
      label: "Account roles",
    },
    {
      value: "24/7",
      label: "Secure Cloud Access",
    },
  ];

  const [sportsTheme, setSportsTheme] = useState(() => {
    try {
      return localStorage.getItem("uspLandingTheme") !== "classic";
    } catch {
      return true; // Sports theme is the default.
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        "uspLandingTheme",
        sportsTheme ? "sports" : "classic",
      );
    } catch {
      // The toggle still works if browser storage is unavailable.
    }
  }, [sportsTheme]);
  return (
    <main className="usp-landing">
      {sportsTheme && <style>{sportsCss}</style>}
      <nav className="usp-nav">
        <Link to="/" className="usp-brand">
          <img src="/rink/prospector-180.png" alt="" className="usp-brand-logo" />

          <span>
            <strong>United Sports Prospects</strong>
            <small>Home of The Prospector</small>
          </span>
        </Link>

        <div className="usp-nav-links">
          <a href="#products">Platform</a>
          <a href="#intelligence">Intelligence</a>
          <a href="#experiences">Experiences</a>
          <a href="/blog/">Hockey stories</a>
          <Link to="/trust">Trust</Link>
          <Link to="/about">About</Link>
          <Link to="/contact">Contact</Link>
        </div>

        <div className="usp-nav-actions usp-nav-actions-with-pricing">
          <Link to="/pricing" className="usp-text-link">
            Pricing
          </Link>
          <Link to="/login" className="usp-text-link">
            Sign In
          </Link>

          <Link to="/register" className="usp-button usp-button-small">
            Start Free Trial
          </Link>
        </div>
      </nav>
<button
              type="button"
              className="usp-button usp-button-small usp-button-secondary"
              aria-pressed={sportsTheme}
              onClick={() => setSportsTheme((current) => !current)}
            >
              {sportsTheme ? "View Classic Theme" : "View Sports Theme"}
            </button>
      <section className="usp-hero">
      
        <div className="usp-hero-glow usp-hero-glow-one" />
        <div className="usp-hero-glow usp-hero-glow-two" />

        <div className="usp-hero-content">
          <p className="usp-eyebrow">For the hockey community</p>

          <h1>{publicSeoPages["/"].heading}</h1>

          <p className="usp-hero-copy">{publicSeoPages["/"].tagline}</p>
          <p className="usp-hero-copy"><strong>{publicSeoPages["/"].editorialNote}</strong></p>

          <div className="usp-hero-trial">
            <Link to="/register" className="usp-button usp-trial-button">
              Start Your 14-Day Free Trial
            </Link>
            <Link to="/pricing" className="usp-button usp-button-secondary">
              See Pricing
            </Link>
            <Link to="/invite" className="usp-button usp-button-secondary">Can’t find your player? Invite them</Link>
            <p className="usp-trial-detail">
              Choose Scout, Player, Family, Media, or Fan when you sign up.
            </p>
            <p className="usp-trial-detail">
              Cancel before your 14-day trial ends and you won’t be charged. Payments are handled by Stripe.
            </p>
            <p className="usp-trial-detail">
              Cancel in Billing at any time. If you’ve paid, you keep access
              until that billing period ends.{" "}
              <Link to="/refund-policy">Refund policy</Link>
            </p>
          </div>

          <ul className="usp-role-benefits" aria-label="Five Prospector roles and benefits">
            <li>
              <strong>Scout</strong>
              <span>Find hidden gems, research prospects, and focus your scouting decisions.</span>
            </li>
            <li>
              <strong>Player</strong>
              <span>Claim your profile, showcase your career, and preserve your milestones.</span>
            </li>
            <li>
              <strong>Family</strong>
              <span>Find your athlete, explore their player card, and understand their hockey journey.</span>
            </li>
            <li>
              <strong>Media</strong>
              <span>Discover player stories and submit career photos, articles, and game moments for review.</span>
            </li>
            <li>
              <strong>Fan</strong>
              <span>Discover emerging talent, explore player stories, and save your favourite player cards.</span>
            </li>
          </ul>
        </div>

        <div className="usp-hero-visual">
          <div className="usp-data-orbit usp-data-orbit-large" />
          <div className="usp-data-orbit usp-data-orbit-small" />

          <figure className="usp-prospector-artwork">
            <img
              src="/prospectorHero.png"
              alt="The Prospector hockey scouting artwork showing a scout, a player on the ice, and a global player network."
              width="1672"
              height="941"
              fetchPriority="high"
              decoding="async"
            />
            <figcaption>
              The Prospector for hockey scouting and shareable player cards.
            </figcaption>
          </figure>
        </div>
      </section>

      <section className="usp-stat-strip" aria-label="Platform statistics">
        {platformStats.map((stat) => (
          <article key={stat.label}>
            <strong>{stat.value}</strong>
            <span>{stat.label}</span>
          </article>
        ))}
      </section>

      <ul className="usp-coverage-sample" aria-label="Examples of countries in the prospect database">
        {representedCountries.map(([flag, country]) => (
          <li key={country}>
            <span aria-hidden="true">{flag}</span> {country}
          </li>
        ))}
      </ul>

      <section className="usp-section usp-intro-section">
        <div className="usp-section-heading">
          <h2>Know who to watch before you head to the rink</h2>
        </div>

        <div className="usp-intro-copy">
          <p>
            Search across leagues to find prospects you might have missed.
            Compare player stats and build a watch list for the games you plan
            to attend.
          </p>

          <p>
            Keep stats, career history, and your scouting notes together so
            you can explain why a player is worth a closer look to your hockey staff.
          </p>
        </div>
      </section>

      <section id="products" className="usp-section">
        <div className="usp-section-heading centered">
          <h2>Scouting tools and player cards</h2>

          <p>
            Scouts can research and compare prospects. Players, families, fans,
            and media can follow players and share their milestones.
          </p>
        </div>

        <div className="usp-product-grid">
          <article className="usp-product-card usp-product-card-hockey">
            <div className="usp-product-topline">
              <span className="usp-sport-mark">P</span>
              <span className="usp-product-status">Live</span>
            </div>

            <p className="usp-eyebrow">Know Where They Stand</p>

            <h3>Global Hockey Prospects</h3>

            <p>
              Search player profiles, compare performance and career history,
              and keep scouting notes as you narrow your watch list.
            </p>

            <ul>
              <li>{counts ? `${prospectCount} hockey prospect records` : "Hockey prospect records"}</li>
              <li>{counts ? `Players represented across ${countryCount} countries` : "International player coverage"}</li>
              <li>Global search, research, and profile enrichment</li>
              <li>Analytics, competitive context, and scouting workflows</li>
            </ul>

            <Link to="/dashboard" className="usp-card-link">
              Explore prospect scouting
              <span aria-hidden="true">→</span>
            </Link>
          </article>

          <article
            id="experiences"
            className="usp-product-card usp-product-card-future"
          >
            <div className="usp-product-topline">
              <span className="usp-sport-mark">+</span>
              <span className="usp-product-status">Connected</span>
            </div>

            <h3>Share a hockey player card</h3>

            <p>
              Follow a player's progress and add a photo or write about a game
              or milestone. Share the card with your name on it.
            </p>
          </article>
        </div>
      </section>

      <section
        id="intelligence"
        className="usp-section usp-intelligence-section"
      >
        <div className="usp-section-heading">
          <h2>From prospect search to shareable player cards</h2>
        </div>

        <div className="usp-feature-grid">
          {intelligenceFeatures.map((feature) => (
            <article key={feature.number} className="usp-feature-card">
              <span>{feature.number}</span>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="platform" className="usp-section usp-platform-section">
        <div className="usp-platform-copy">
          <h2>Know where the player information comes from</h2>

          <p>
            Player profiles bring together information from across leagues.{" "}
            <Link to="/data-sources">Read about our data sources</Link> and
            confirm important stats with the league or team before relying on
            them in a report.
          </p>
          <div className="usp-ai-workflow">
            <h3>AI-assisted player research</h3>
            <p>
              Open a player in the Scout workspace and choose <strong>Enrich Player</strong>{" "}
              to refresh the profile. AI can help organize player information.
              Check important stats with the league or team, then record your
              own evaluation in <strong>Scout Notes</strong>.
            </p>
            <Link to="/responsible-ai">How we use AI in scouting</Link>
          </div>
        </div>

        <div className="usp-platform-panel">
          <div className="usp-platform-metric">
            <span>Published database count</span>
            <strong>Global</strong>
            <small>{counts ? `${prospectCount} hockey prospect records` : "Hockey prospect records"}</small>
          </div>

          <div className="usp-platform-meter">
            <div>
              <span>Global Coverage</span>
              <strong>{counts ? `${countryCount} countries` : "International coverage"}</strong>
            </div>

            <div className="usp-meter-track">
              <span style={{ width: "86%" }} />
            </div>
          </div>

          <div className="usp-platform-meter">
            <div>
              <span>Account roles</span>
              <strong>Scout, Player, Family, Media, and Fan</strong>
            </div>

            <div className="usp-meter-track">
              <span style={{ width: "92%" }} />
            </div>
          </div>

          <div className="usp-platform-meter">
            <div>
              <span>Platform Availability</span>
              <strong>Secure cloud access</strong>
            </div>

            <div className="usp-meter-track">
              <span style={{ width: "96%" }} />
            </div>
          </div>
        </div>
      </section>

      <section className="usp-section usp-audience-section">
        <div className="usp-section-heading centered">
          <h2>Who uses The Prospector</h2>
          <p>
            Scouts can sign up for individual accounts today. More detailed
            permissions for teams with multiple scouts are on the roadmap.
          </p>
        </div>

        <div className="usp-audience-grid">
          {audiences.map((audience) => (
            <article key={audience}>
              <span />
              <strong>{audience}</strong>
            </article>
          ))}
        </div>
      </section>

      <ProductTestimonials className="usp-section" />

      <section id="trust" className="usp-section usp-trust-section">
        <div className="usp-trust-copy">
          <p className="usp-eyebrow">Trust and Responsibility</p>

          <h2>Player information requires security, transparency, and care.</h2>

          <p>
            United Sports Prospects is built with clear data practices, secure
            accounts, role-based access, responsible technology use, accessible
            experiences, and transparent platform policies.
          </p>
          <ReadingPath path="/" />
          <p>Sign in to access your scouting workspace.</p>
          <p>
            Adding a photo of a young player? Only share photos you have
            permission to use.{" "}
            <Link to="/privacy">Read how we handle player information</Link>{" "}
            or <Link to="/contact">contact us about a photo</Link>.
          </p>
          <p>
            <Link to="/about">Meet Jay Tranberg, the founder</Link>
          </p>
        </div>

        <div className="usp-trust-links">
          {trustLinks.map((item) => (
            <Link key={item.to} to={item.to}>
              <span>{item.label}</span>
              <strong aria-hidden="true">→</strong>
            </Link>
          ))}
        </div>
      </section>

      <section className="usp-cta-section">
        <div>
          <h2>Get ready for your next scouting trip</h2>

          <p>
            Review player profiles and build a watch list for the games you
            plan to attend.
          </p>
        </div>

        <div className="usp-cta-actions">
          <Link to="/register" className="usp-button">
            Start your 14-day free trial
          </Link>

          <Link to="/pricing" className="usp-button usp-button-secondary">
            See Pricing
          </Link>
        </div>
      </section>

      <footer className="usp-footer">
        <div className="usp-footer-brand">
          <Link to="/" className="usp-brand">
            <img src="/rink/prospector-180.png" alt="" className="usp-brand-logo" />

            <span>
              <strong>United Sports Prospects</strong>
              {/* <small>Home of The Prospector</small> */}
            </span>
          </Link>

          <p>
            Hockey prospect research, scouting notes, watch lists, and
            shareable player cards.
          </p>
        </div>

        <div className="usp-footer-column">
          <strong>Platform</strong>
          <Link to="/dashboard">The Prospector</Link>
          <Link to="/pricing">Pricing</Link>
          <a href="/vs/elite-prospects">The Prospector vs Elite Prospects</a>
          <a href="/vs/rinknet">The Prospector vs RinkNet</a>
          <Link to="/register">Create Account</Link>
          <Link to="/login">Sign In</Link>
        </div>

        <div className="usp-footer-column">
          <strong>Company</strong>
          <Link to="/about">About</Link>
          <a href="/blog/">Blog</a>
          <Link to="/contact">Contact</Link>
          <a href="mailto:build@appintelligence.ca">build@appintelligence.ca</a>
          <Link to="/release-notes">Release Notes</Link>

          <a href="https://appintelligence.ca" target="_blank" rel="noreferrer">
            App Intelligence.ca
          </a>
        </div>

        <div className="usp-footer-column">
          <strong>Trust</strong>
          <Link to="/trust">Trust Center</Link>
          <Link to="/data-sources">Data sources</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/security">Security</Link>
          <Link to="/responsible-ai">Responsible AI</Link>
          <Link to="/refund-policy">Refund Policy</Link>
        </div>

        <div className="usp-footer-bottom">
          <span>© 2026 United Sports Prospects. All rights reserved.</span>
          <Link to="/about">Built by Jay Tranberg, App Intelligence.ca</Link>
        </div>
      </footer>
    </main>
  );
}
