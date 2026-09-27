import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import "./LandingPage.css";
import sportsCss from "./LandingPage.sports.css?inline";

const platformStats = [
  {
    value: "Hundreds of Thousands",
    label: "Player Profiles",
  },
  {
    value: "109",
    label: "Countries Represented",
  },
  {
    value: "6",
    label: "Connected Experiences",
  },
  {
    value: "24/7",
    label: "Secure Cloud Access",
  },
];

const intelligenceFeatures = [
  {
    number: "01",
    title: "Find Your Player",
    description:
      "Search a global player network and choose the player whose progress, potential, and story matter to you.",
  },
  {
    number: "02",
    title: "Know the Moment",
    description:
      "Use career information, performance data, research, and scouting context to understand where the player stands right now.",
  },
  {
    number: "03",
    title: "Make Your Play",
    description:
      "Recognize the moment with your perspective, photograph, media, or story and add your name to the player card you helped create.",
  },
  {
    number: "04",
    title: "Preserve the Journey",
    description:
      "Turn a moment in the player’s competitive journey into a lasting, shareable snapshot that can be revisited over time.",
  },
];

const audiences = [
  "Players",
  "Families",
  "Fans",
  "Media and Broadcasters",
  "Professional Scouts",
  "Teams and Organizations",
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
          <img src="/icon.png" alt="" className="usp-brand-logo" />

          <span>
            <strong>United Sports Prospects</strong>
            {/* <small>Presents -  The Prospector</small> */}
          </span>
        </Link>

        <div className="usp-nav-links">
          <a href="#products">Platform</a>
          <a href="#intelligence">Intelligence</a>
          <a href="#experiences">Experiences</a>
          <a href="#trust">Trust</a>
          <Link to="/about">About</Link>
          <Link to="/contact">Contact</Link>
        </div>

        <div className="usp-nav-actions">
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
          <p className="usp-eyebrow">Your Player = Your Play</p>

          <h1>Global Hockey Scouting and Player Intelligence</h1>

          <p className="usp-hero-copy">
            Every big-league hockey story begins with an up-and-comer. The
            Prospector helps emerging hockey players, families, fans, media,
            scouts, and teams follow development, understand the competition,
            build player visibility, and preserve the journey.
          </p>

          <p className="usp-hero-copy">
            Your player needs your play. Follow their progress, understand the
            competition, build their visibility, and capture a defining moment
            with your name on the card that preserves it.
          </p>

          <div className="usp-hero-trial">
            <p className="usp-trial-headline">
              <strong>Make Your Play to start your 14-Day</strong>
            </p>

            <Link to="/register" className="usp-button usp-trial-button">
              Free Trial
            </Link>

            <p className="usp-trial-detail">
              Choose the experience that fits you—Scout, Player, Family, Media,
              or Fan.
            </p>
          </div>

          <div className="usp-hero-proof">
            <span>Take action</span>
            <span>Be the moment</span>
            <span>Preserve the journey</span>
            
          </div>
        </div>

        <div className="usp-hero-visual">
          <div className="usp-data-orbit usp-data-orbit-large" />
          <div className="usp-data-orbit usp-data-orbit-small" />

          <div className="usp-platform-preview">
            <div className="usp-preview-header">
              <div>
                <span className="usp-preview-label">
                  United Sports Prospects
                </span>

                <strong>Global Player Network</strong>
              </div>

              <span className="usp-live-badge">Live Platform</span>
            </div>

            <div className="usp-preview-map">
              <div className="usp-world-grid" />

              <span className="usp-map-point point-one" />
              <span className="usp-map-point point-two" />
              <span className="usp-map-point point-three" />
              <span className="usp-map-point point-four" />
              <span className="usp-map-point point-five" />

              <div className="usp-map-copy">
                <strong>109 Countries</strong>
                <span>Connected player intelligence</span>
              </div>
            </div>

            <div className="usp-preview-stats">
              <div>
                <strong>Global</strong>
                <span>Player Profiles</span>
              </div>

              <div>
                <strong>6</strong>
                <span>Experiences</span>
              </div>

              <div>
                <strong>24/7</strong>
                <span>Platform Access</span>
              </div>
            </div>
          </div>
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

      <section className="usp-section usp-intro-section">
        <div className="usp-section-heading">
          <p className="usp-eyebrow">Your Player. Your Play.</p>

          <h2>
            They create the moments. You make sure those moments are remembered.
          </h2>
        </div>

        <div className="usp-intro-copy">
          <p>
            Every season brings new competition, new milestones, and new
            stories. The Prospector gives you the player intelligence to
            recognize when a moment matters—and the tools to capture it while it
            is happening.
          </p>

          <p>
            Families, fans, media professionals, and scouts each see something
            different in a player. Find your player, bring your perspective, and
            put your name on a card that preserves this snapshot in their
            journey.
          </p>
        </div>
      </section>

      <section id="products" className="usp-section">
        <div className="usp-section-heading centered">
          <p className="usp-eyebrow">Two Halves. One Player Journey.</p>

          <h2>
            Understand where the player stands. Preserve what the moment means.
          </h2>

          <p>
            Competitive intelligence establishes the moment. The people around
            the player bring the photographs, stories, recognition, and support
            that make it worth preserving.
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
              Discover, research, compare, and evaluate players within the real
              competitive landscape. See the performance, development, career
              information, and scouting context behind this moment in time.
            </p>

            <ul>
              <li>Hundreds of thousands of player profiles</li>
              <li>Players represented across 109 countries</li>
              <li>Global search, research, and profile enrichment</li>
              <li>Analytics, competitive context, and scouting workflows</li>
            </ul>

            <Link to="/dashboard" className="usp-card-link">
              Let's Preserve A Moment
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

            <p className="usp-eyebrow">Make Your Play</p>

            <h3>Be the one who captures the moment.</h3>

            <p>
              Spot the milestone. Add the photograph, media, story, or personal
              perspective. Create a shareable player card with your name on it
              and preserve the moment as part of the player’s journey.
            </p>

            <div className="usp-future-sports">
              <span>Follow Your Player</span>
              <span>Spot the Moment</span>
              <span>Add the Photograph</span>
              <span>Tell the Story</span>
              <span>Put Your Name on the Card</span>
              <span>Preserve the Journey</span>
            </div>
          </article>
        </div>
      </section>

      <section
        id="intelligence"
        className="usp-section usp-intelligence-section"
      >
        <div className="usp-section-heading">
          <p className="usp-eyebrow">How You Make Your Play</p>

          <h2>Friendly competition starts with being the one who notices.</h2>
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
          <p className="usp-eyebrow">The Technology</p>

          <h2>Modern infrastructure supporting a growing player ecosystem.</h2>

          <p>
            United Sports Prospects combines a responsive React experience with
            secure Node APIs, MongoDB data architecture, cloud deployment,
            authentication, role-based workspaces, subscription management,
            analytics, and scalable database aggregation.
          </p>

          <div className="usp-platform-tags">
            <span>Global Player Search</span>
            <span>MongoDB Analytics</span>
            <span>Secure Authentication</span>
            <span>Role-Based Workspaces</span>
            <span>Player Career Profiles</span>
            <span>Family Hubs</span>
            <span>Fan Experiences</span>
            <span>Media Research</span>
            <span>Scouting Workflows</span>
            <span>Subscription Management</span>
            <span>Cloud APIs</span>
            <span>Responsive Experience</span>
          </div>
        </div>

        <div className="usp-platform-panel">
          <div className="usp-platform-metric">
            <span>Database Scale</span>
            <strong>Global</strong>
            <small>Hundreds of thousands of player records and growing</small>
          </div>

          <div className="usp-platform-meter">
            <div>
              <span>Global Coverage</span>
              <strong>109 countries</strong>
            </div>

            <div className="usp-meter-track">
              <span style={{ width: "86%" }} />
            </div>
          </div>

          <div className="usp-platform-meter">
            <div>
              <span>Connected Experiences</span>
              <strong>Players to organizations</strong>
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
          <p className="usp-eyebrow">Everyone Has a Play</p>

          <h2>
            Different perspectives. One player. One journey worth preserving.
          </h2>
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

      <section id="trust" className="usp-section usp-trust-section">
        <div className="usp-trust-copy">
          <p className="usp-eyebrow">Trust and Responsibility</p>

          <h2>Player information requires security, transparency, and care.</h2>

          <p>
            United Sports Prospects is built with clear data practices, secure
            accounts, role-based access, responsible technology use, accessible
            experiences, and transparent platform policies.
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
          <p className="usp-eyebrow">Your Player = Your Play</p>

          <h2>Take action. Be the moment. Preserve the journey.</h2>

          <p>
            Find the player who matters to you, understand where they stand, and
            preserve the moments shaping their journey. Explore the complete
            platform free for 14 days.
          </p>
        </div>

        <div className="usp-cta-actions">
          <Link to="/register" className="usp-button">
            Make Your Play & Start Your 14-Day ...free trial
          </Link>

          <Link to="/login" className="usp-button usp-button-secondary">
            Continue Your Journey
          </Link>
        </div>
      </section>

      <footer className="usp-footer">
        <div className="usp-footer-brand">
          <Link to="/" className="usp-brand">
            <img src="/icon.png" alt="" className="usp-brand-logo" />

            <span>
              <strong>United Sports Prospects</strong>
              {/* <small>Home of The Prospector</small> */}
            </span>
          </Link>

          <p>
            Global player intelligence, career preservation, scouting, media
            research, fan discovery, and connected player experiences.
          </p>
        </div>

        <div className="usp-footer-column">
          <strong>Platform</strong>
          <Link to="/dashboard">The Prospector</Link>
          <Link to="/register">Create Account</Link>
          <Link to="/login">Sign In</Link>
        </div>

        <div className="usp-footer-column">
          <strong>Company</strong>
          <Link to="/about">About</Link>
          <Link to="/contact">Contact</Link>
          <a href="mailto:build@appintelligence.ca">build@appintelligence.ca</a>
          <Link to="/release-notes">Release Notes</Link>

          <a href="https://appintelligence.ca" target="_blank" rel="noreferrer">
            App Intelligence
          </a>
        </div>

        <div className="usp-footer-column">
          <strong>Trust</strong>
          <Link to="/trust">Trust Center</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/security">Security</Link>
          <Link to="/responsible-ai">Responsible AI</Link>
          <Link to="/refund-policy">Refund Policy</Link>
        </div>

        <div className="usp-footer-bottom">
          <span>© 2026 United Sports Prospects. All rights reserved.</span>
          <span>Powered by App Intelligence</span>
        </div>
      </footer>
    </main>
  );
}
