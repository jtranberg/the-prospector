import { Link } from "react-router-dom";

import "./LandingPage.css";

// =====================================================
// FUTURE PRODUCT: FOOTBALL PROSPECTOR
// Keep this configuration ready for the public launch.
// Uncomment it when Football Prospector returns to the site.
// =====================================================
//
// const FOOTBALL_APP_URL =
//   import.meta.env.VITE_FOOTBALL_APP_URL || "http://localhost:5174";

const platformStats = [
  {
    value: "261,556+",
    label: "Hockey Prospect Profiles",
  },
  {
    value: "109",
    label: "Countries Represented",
  },
  {
    value: "1",
    label: "Flagship Scouting Platform",
  },
  {
    value: "24/7",
    label: "Cloud Access",
  },
];

const intelligenceFeatures = [
  {
    number: "01",
    title: "Player Discovery",
    description:
      "Search global athlete databases by name, team, position, nationality, league, hometown, and provider ID.",
  },
  {
    number: "02",
    title: "Prospect Intelligence",
    description:
      "Enrich athlete records with measurements, career information, performance data, images, and scouting context.",
  },
  {
    number: "03",
    title: "Recruiting Workflows",
    description:
      "Turn large athlete datasets into focused recruiting boards, watch lists, scouting pipelines, and actionable targets.",
  },
  {
    number: "04",
    title: "Global Analytics",
    description:
      "Explore country, position, coverage, recruiting, and prospect-distribution intelligence across the platform.",
  },
];

const audiences = [
  "Professional Scouts",
  "Teams and Organizations",
  "College Programs",
  "Junior Programs",
  "Recruiters",
  "Sports Agencies",
  "Player Development Staff",
  "Media and Broadcasters",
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
            <small>Home of The Prospector</small>
          </span>
        </Link>

        <div className="usp-nav-links">
          <a href="#products">Products</a>
          <a href="#intelligence">Intelligence</a>
          <a href="#platform">Platform</a>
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
            Global Hockey Scouting and Recruiting Technology
          </p>

          <h1>
            Global athlete intelligence for the next generation of scouting.
          </h1>

          <p className="usp-hero-copy">
            United Sports Prospects helps scouts, recruiters, teams, media,
            organizations, and athlete-development professionals discover,
            research, evaluate, and understand athletic talent.
          </p>

          {/* =====================================================
              FUTURE PRODUCT LAUNCH BUTTONS

              The Hockey Prospector remains the flagship product.

              Uncomment this section when the public product-launch
              buttons are ready. Restore FOOTBALL_APP_URL above before
              restoring the Football Prospector button.
          =====================================================

          <div className="usp-hero-actions">
            <Link to="/dashboard" className="usp-button">
              Launch Hockey Prospector
            </Link>

            <a
              href={FOOTBALL_APP_URL}
              className="usp-button usp-button-secondary"
            >
              Launch Football Prospector
            </a>
          </div>

          ===================================================== */}

          <div className="usp-hero-proof">
            <span>Global player discovery</span>
            <span>Secure cloud platform</span>
            <span>Data-driven recruiting</span>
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

                <strong>Global Intelligence Network</strong>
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
                <span>Connected athlete intelligence</span>
              </div>
            </div>

            <div className="usp-preview-stats">
              <div>
                <strong>261K+</strong>
                <span>Hockey Profiles</span>
              </div>

              <div>
                <strong>109</strong>
                <span>Countries</span>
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

          <h2>Built to turn athlete data into scouting intelligence.</h2>
        </div>

        <div className="usp-intro-copy">
          <p>
            Athlete records alone do not create an advantage. United Sports
            Prospects combines search, enrichment, analytics, research, secure
            accounts, and recruiting workflows to help users move from raw
            information to meaningful decisions.
          </p>

          <p>
            The platform is currently focused on hockey scouting and athlete
            intelligence while maintaining an architecture designed to expand
            into additional sports in the future.
          </p>
        </div>
      </section>

      <section id="products" className="usp-section">
        <div className="usp-section-heading centered">
          <p className="usp-eyebrow">Our Products</p>
          <h2>One company. One flagship athlete intelligence platform.</h2>

          <p>
            The Prospector brings global hockey discovery, enrichment,
            analytics, recruiting workflows, and player intelligence together
            under the United Sports Prospects platform.
          </p>
        </div>

        <div className="usp-product-grid">
          <article className="usp-product-card usp-product-card-hockey">
            <div className="usp-product-topline">
              <span className="usp-sport-mark">H</span>
              <span className="usp-product-status">Live</span>
            </div>

            <p className="usp-eyebrow">Hockey Intelligence</p>
            <h3>The Prospector</h3>

            <p>
              Search and evaluate a global hockey database with athlete
              enrichment, country analytics, recruiting pipelines, scouting
              tools, and publishable player profiles.
            </p>

            <ul>
              <li>261,556+ hockey profiles</li>
              <li>109 countries represented</li>
              <li>Global search and player enrichment</li>
              <li>Scouting analytics and player cards</li>
            </ul>

            <Link to="/dashboard" className="usp-card-link">
              Launch Hockey Prospector
              <span aria-hidden="true">→</span>
            </Link>
          </article>

          {/* =====================================================
              FUTURE PRODUCT: FOOTBALL PROSPECTOR

              Hidden during the flagship Hockey Prospector launch.

              Before restoring this card:
              1. Uncomment FOOTBALL_APP_URL at the top of this file.
              2. Confirm the deployed football URL.
              3. Restore any matching footer and hero links.
          =====================================================

          <article className="usp-product-card usp-product-card-football">
            <div className="usp-product-topline">
              <span className="usp-sport-mark">F</span>
              <span className="usp-product-status">Live</span>
            </div>

            <p className="usp-eyebrow">Football Intelligence</p>
            <h3>Football Prospector</h3>

            <p>
              Search current college football rosters, athlete profiles,
              recruiting histories, hometown data, measurements, rankings, and
              team information.
            </p>

            <ul>
              <li>College football athlete search</li>
              <li>Recruiting ratings and rankings</li>
              <li>Roster, position, and hometown intelligence</li>
              <li>Expandable football recruiting architecture</li>
            </ul>

            <a href={FOOTBALL_APP_URL} className="usp-card-link">
              Launch Football Prospector
              <span aria-hidden="true">→</span>
            </a>
          </article>

          ===================================================== */}

          <article className="usp-product-card usp-product-card-future">
            <div className="usp-product-topline">
              <span className="usp-sport-mark">+</span>
              <span className="usp-product-status muted">Roadmap</span>
            </div>

            <p className="usp-eyebrow">Platform Roadmap</p>

            <h3>Growing Beyond Hockey</h3>

            <p>
              United Sports Prospects is engineered as a multi-sport athlete
              intelligence platform. Hockey is our flagship product, with
              additional sports planned as the platform continues to expand.
            </p>

            <div className="usp-future-sports">
              <span>🏈 Football</span>
              <span>⚾ Baseball</span>
              <span>⚽ Soccer</span>
              <span>🥍 Lacrosse</span>
              <span>🏐 Volleyball</span>
            </div>
          </article>
        </div>
      </section>

      <section
        id="intelligence"
        className="usp-section usp-intelligence-section"
      >
        <div className="usp-section-heading">
          <p className="usp-eyebrow">Athlete Intelligence</p>
          <h2>Designed for discovery, research, and decisions.</h2>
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
          <p className="usp-eyebrow">The Platform</p>

          <h2>Modern infrastructure built for a growing athlete database.</h2>

          <p>
            United Sports Prospects combines a modern React experience with
            secure Node APIs, MongoDB data architecture, cloud deployment,
            authentication, subscription workflows, analytics, and scalable
            database aggregation.
          </p>

          <div className="usp-platform-tags">
            <span>Global Search</span>
            <span>MongoDB Analytics</span>
            <span>Secure Authentication</span>
            <span>Role-Based Access</span>
            <span>Cloud APIs</span>
            <span>Responsive Experience</span>
            <span>Scouting Workflows</span>
            <span>Expandable Architecture</span>
          </div>
        </div>

        <div className="usp-platform-panel">
          <div className="usp-platform-metric">
            <span>Database Scale</span>
            <strong>261,556+</strong>
            <small>Hockey prospect records and growing</small>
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
              <span>Platform Availability</span>
              <strong>Cloud deployed</strong>
            </div>

            <div className="usp-meter-track">
              <span style={{ width: "96%" }} />
            </div>
          </div>

          <div className="usp-platform-meter">
            <div>
              <span>Database Growth</span>
              <strong>Continuously expanding</strong>
            </div>

            <div className="usp-meter-track">
              <span style={{ width: "88%" }} />
            </div>
          </div>
        </div>
      </section>

      <section className="usp-section usp-audience-section">
        <div className="usp-section-heading centered">
          <p className="usp-eyebrow">Built For</p>
          <h2>Technology for the people who evaluate and develop talent.</h2>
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
            Athlete intelligence requires security, transparency, and care.
          </h2>

          <p>
            United Sports Prospects is being built with clear data practices,
            secure account controls, responsible technology use, accessible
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
          <p className="usp-eyebrow">Discover What Comes Next</p>

          <h2>Start exploring the future of athlete intelligence.</h2>

          <p>
            Search global prospects, investigate player histories, evaluate
            recruiting information, and build a better understanding of athletic
            talent.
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
            Global hockey scouting, recruiting, athlete research, and prospect
            intelligence technology.
          </p>
        </div>

        <div className="usp-footer-column">
          <strong>Products</strong>
          <Link to="/dashboard">Hockey Prospector</Link>

          {/* =====================================================
              FUTURE PRODUCT: FOOTBALL PROSPECTOR

              Restore this link when the football product returns
              to the public landing page.

          <a href={FOOTBALL_APP_URL}>Football Prospector</a>

          ===================================================== */}

          <Link to="/register">Create Account</Link>
          <Link to="/login">Sign In</Link>
        </div>

        <div className="usp-footer-column">
          <strong>Company</strong>
          <Link to="/about">About</Link>
          <Link to="/contact">Contact</Link>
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
