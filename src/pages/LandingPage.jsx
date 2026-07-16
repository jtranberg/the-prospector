import { Link } from "react-router-dom";

import "./LandingPage.css";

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
    title: "Player Discovery",
    description:
      "Search a global player database by name, team, position, nationality, league, hometown, and provider ID.",
  },
  {
    number: "02",
    title: "Player Intelligence",
    description:
      "Bring measurements, career information, performance data, images, research, and scouting context into one connected profile.",
  },
  {
    number: "03",
    title: "Connected Experiences",
    description:
      "Give players, families, fans, media professionals, scouts, and organizations experiences designed around how they use player information.",
  },
  {
    number: "04",
    title: "Research and Analytics",
    description:
      "Explore player distribution, countries, positions, coverage, performance, recruiting information, and emerging stories.",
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
  return (
    <main className="usp-landing">
      <nav className="usp-nav">
        <Link to="/" className="usp-brand">
          <img src="/icon.png" alt="" className="usp-brand-logo" />

          <span>
            <strong>United Sports Prospects</strong>
            <small>Presents -  The Prospector</small>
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
            Create Account
          </Link>
        </div>
      </nav>

      <section className="usp-hero">
        <div className="usp-hero-glow usp-hero-glow-one" />
        <div className="usp-hero-glow usp-hero-glow-two" />

        <div className="usp-hero-content">
          <p className="usp-eyebrow">
            Global Player Intelligence and Career Technology
          </p>

          <h1>
            One connected platform for the people around every player.
          </h1>

          <p className="usp-hero-copy">
            United Sports Prospects connects player discovery, career
            information, research, scouting, storytelling, and shared experiences
            for players, families, fans, media professionals, scouts, teams, and
            organizations.
          </p>

          <div className="usp-hero-proof">
            <span>Global player discovery</span>
            <span>Connected account experiences</span>
            <span>Secure career intelligence</span>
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
          <p className="usp-eyebrow">One Connected Platform</p>

          <h2>
            Built around players, careers, stories, and the people who follow them.
          </h2>
        </div>

        <div className="usp-intro-copy">
          <p>
            Player records alone do not create meaningful intelligence. United
            Sports Prospects combines global search, profile enrichment,
            analytics, research, secure accounts, career tools, and connected
            experiences in one platform.
          </p>

          <p>
            A player can build and preserve a career. A family can follow and
            protect the journey. Fans can discover talent. Media professionals can
            find stories. Scouts and organizations can research, evaluate, and
            make informed decisions.
          </p>
        </div>
      </section>

      <section id="products" className="usp-section">
        <div className="usp-section-heading centered">
          <p className="usp-eyebrow">The Platform</p>

          <h2>
            Player intelligence that becomes more useful with every connection.
          </h2>

          <p>
            The Prospector brings global player discovery, detailed profiles,
            enrichment, analytics, research, scouting tools, career preservation,
            and audience-specific experiences together under United Sports
            Prospects.
          </p>
        </div>

        <div className="usp-product-grid">
          <article className="usp-product-card usp-product-card-hockey">
            <div className="usp-product-topline">
              <span className="usp-sport-mark">P</span>
              <span className="usp-product-status">Live</span>
            </div>

            <p className="usp-eyebrow">Global Player Intelligence</p>

            <h3>The Prospector</h3>

            <p>
              Discover, research, evaluate, and understand players through a
              growing global database supported by profile enrichment, analytics,
              career information, scouting workflows, and shareable player
              intelligence.
            </p>

            <ul>
              <li>Hundreds of thousands of player profiles</li>
              <li>Players represented across 109 countries</li>
              <li>Global search, research, and profile enrichment</li>
              <li>Analytics, player cards, timelines, and scouting tools</li>
            </ul>

            <Link to="/dashboard" className="usp-card-link">
              Open The Prospector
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

            <p className="usp-eyebrow">Connected Experiences</p>

            <h3>One player. Many meaningful perspectives.</h3>

            <p>
              United Sports Prospects gives each part of the player ecosystem a
              dedicated experience while keeping player information connected
              through one secure platform.
            </p>

            <div className="usp-future-sports">
              <span>Player Careers</span>
              <span>Family Hubs</span>
              <span>Fan Discovery</span>
              <span>Media Research</span>
              <span>Scout Workspaces</span>
              <span>Organization Intelligence</span>
            </div>
          </article>
        </div>
      </section>

      <section
        id="intelligence"
        className="usp-section usp-intelligence-section"
      >
        <div className="usp-section-heading">
          <p className="usp-eyebrow">Player Intelligence</p>

          <h2>
            Designed for discovery, career preservation, research, and decisions.
          </h2>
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

          <h2>
            Modern infrastructure supporting a growing player ecosystem.
          </h2>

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
          <p className="usp-eyebrow">Built For</p>

          <h2>
            One platform connecting everyone invested in a player’s journey.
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

          <h2>
            Player information requires security, transparency, and care.
          </h2>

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
          <p className="usp-eyebrow">Find Your Connection</p>

          <h2>
            Discover players, preserve careers, follow journeys, and uncover
            stories.
          </h2>

          <p>
            Create the experience that fits your connection to the player
            ecosystem—whether you are a player, family member, fan, media
            professional, scout, or organization.
          </p>
        </div>

        <div className="usp-cta-actions">
          <Link to="/register" className="usp-button">
            Create an Account
          </Link>

          <Link to="/login" className="usp-button usp-button-secondary">
            Sign In
          </Link>
        </div>
      </section>

      <footer className="usp-footer">
        <div className="usp-footer-brand">
          <Link to="/" className="usp-brand">
            <img src="/icon.png" alt="" className="usp-brand-logo" />

            <span>
              <strong>United Sports Prospects</strong>
              <small>Home of The Prospector</small>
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
          <Link to="/release-notes">Release Notes</Link>

          <a
            href="https://appintelligence.ca"
            target="_blank"
            rel="noreferrer"
          >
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