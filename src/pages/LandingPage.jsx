import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { useSubscriptionOffers } from "../lib/useSubscriptionOffers";

import "./LandingPage.css";
import "./LandingPage.testimonials.css";
import sportsCss from "./LandingPage.sports.css?inline";

const testimonials = [
  {
    name: "Eric",
    role: "Scout",
    quote: "The information at my fingertips is essential for my workflow.",
  },
  {
    name: "Jessica",
    role: "Family",
    quote:
      "I have a way to support, track, and remember how well my son is playing, and I can update the stats after each game. I get my name on the hockey card for life.",
  },
  {
    name: "James",
    role: "Player",
    quote:
      "Now I have real stats that the scouts can see, and my family and fans can participate in preserving those memories.",
  },
];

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
  useSubscriptionOffers();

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
            <small>Home of The Prospector</small>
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
          <p className="usp-eyebrow">Your Player = Your Play</p>

          <h1>Global Hockey Scouting and Player Intelligence</h1>

          <p className="usp-hero-copy">
            Search a global hockey prospect database, compare players, and build
            your watch list before you head to the rink.
          </p>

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

          <div className="usp-hero-trial">
            <Link to="/register" className="usp-button usp-trial-button">
              Start Your 14-Day Free Trial
            </Link>
            <p className="usp-trial-detail">
              Choose Scout, Player, Family, Media, or Fan when you sign up.
            </p>
            <p className="usp-trial-detail">
              Cancel before your 14-day trial ends and you won’t be charged. Payments are handled by Stripe.
            </p>
          </div>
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
              The Prospector — hockey intelligence for players, families, fans,
              media, scouts, and teams.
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

      <section className="usp-section" aria-labelledby="usp-testimonials">
        <div className="usp-section-heading centered">
          <h2 id="usp-testimonials">What members say</h2>
        </div>

        <div className="usp-testimonial-grid">
          {testimonials.map(({ name, role, quote }) => (
            <figure className="usp-feature-card usp-testimonial" key={name}>
              <blockquote>
                <p>“{quote}”</p>
              </blockquote>
              <figcaption>
                <strong>{name}</strong> · {role}
              </figcaption>
            </figure>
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
          <p>Sign in to access your scouting workspace.</p>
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
          <Link to="/pricing">Pricing</Link>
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
          <Link to="/about">Built by Jay Tranberg, App Intelligence</Link>
        </div>
      </footer>
    </main>
  );
}
