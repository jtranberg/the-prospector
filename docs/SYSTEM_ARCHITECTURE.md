# TheProspector

**Version:** 2.0 Professional Edition

**Maintained by:** App Intelligence

**Document:** SYSTEM_ARCHITECTURE

**Last Updated:** December 28, 2026

---

# System Architecture

TheProspector is designed as a modular, layered platform that separates presentation, business logic, data management, analytics, and governance into independent responsibilities.

This architecture improves maintainability, scalability, testing, and future feature development while supporting a continuously growing global hockey intelligence database.

---

# Architecture Overview

```text
                   React / Vite frontend
                             │
                     Express REST API
                    Auth and DTO boundary
                             │
          ┌──────────────────┼──────────────────┐
          ▼                  ▼                  ▼
   Athlete database     Identity database     Network database
   Player data          Users / workspaces    Explicit follows
   Enrichment           Membership / roles    Aggregate reach
          │                  │                  │
          └──────────────────┴──────────────────┘
         Versioned performance models + separate network panel
```

---

# Platform Layers

## 1. Presentation Layer

The Presentation Layer provides the user interface and interaction model.

Responsibilities include:

* Dashboard
* Prospect Search
* Analytics
* World Map
* Player Cards
* Trust Center
* Contact & Documentation
* Editorial Prospector Network panel (separate from the shareable card)

Primary Technologies

* React
* Vite
* React Router
* Modern CSS

---

## 2. API Layer

The API Layer manages communication between the frontend and platform services.

Responsibilities

* Prospect Search
* Player Enrichment
* Statistics
* Filtering
* Pagination
* Health Monitoring
* Authenticated, membership-aware network follow/unfollow and aggregate reach

Primary Technologies

* Node.js
* Express

---

## 3. Data Layer

The Data Layer stores structured scouting intelligence.

Current datasets include:

* Prospect Records
* Player Statistics
* Countries
* Positions
* League Information
* Enrichment Data

Primary Technologies

* MongoDB

| Logical database | Responsibility |
| --- | --- |
| Prospect / athlete intelligence | Official athlete records, enrichment, sports statistics |
| Auth / identity | Users, workspaces, membership and role authorization |
| Network (optional) | Explicit follows, per-account uniqueness and aggregate reach |

Network initialization is separate from the core athlete and identity connections. No silent fallback is used. If the configured Network store is unavailable, the core API remains available; Network routes return an unavailable response. Server-side credentials remain private. Account deletion includes Network records.

---

## 4. Intelligence Layer

The Intelligence Layer transforms raw data into meaningful scouting information.

Current capabilities include:

* Versioned skater screening and separate goaltender beta (not comparable or validated career forecasts)
* Consistent skater card/pipeline scoring and version-aware cache
* Player Enrichment
* Hidden Gem Detection
* Search Optimization
* Data Normalization

Future capabilities include:

* AI Reports
* Predictive Analytics
* Organizational Rankings
* Team Intelligence

---

## 5. Visualization Layer

The Visualization Layer converts data into meaningful visual experiences.

Current visualizations

* Analytics Dashboard
* Player Cards
* Separate aggregate Network reach and milestones
* KPI Metrics
* Country Statistics
* Trust Center

Future visualizations

* Draft Boards
* Recruiting Pipelines
* Organization Dashboards
* Interactive Reports

---

## 6. Trust Layer

The Trust Layer provides operational transparency and governance.

Current documentation includes:

* Privacy Policy
* Security
* Responsible AI
* Accessibility
* Compliance
* Terms of Service
* Release Notes
* System Documentation

The Trust Layer reflects the platform's commitment to responsible software engineering.

---

# Data Flow

Typical request flow

```
Browser

↓

React Components

↓

REST API

↓

Business Logic

↓

MongoDB

↓

Response

↓

Dashboard / Player Card
```

---

# Design Principles

The architecture follows several guiding principles.

## Separation of Concerns

Each layer focuses on a specific responsibility.

## Modular Development

Features are organized into reusable components to simplify maintenance and future development.

## Scalability

The architecture is designed to support additional datasets, organizational workspaces, AI services, and analytics without major restructuring.

## Performance

Search, filtering, enrichment, and visualization are optimized to support large prospect datasets while maintaining a responsive user experience.

## Maintainability

Shared layouts, reusable components, and clear separation between frontend and backend reduce technical debt and improve long-term sustainability.

---

# Future Architecture

Planned architectural enhancements include:

* Historical scoring validation and position/league calibration
* Separate goaltender pipeline
* Consent-backed network connections, private collaboration and longitudinal momentum
* AI-generated scouting reports
* Real-time synchronization
* Mobile application support
* Expanded analytics engine
* Additional licensed data integrations

---

See [Prospector Score and Prospector Network](PROSPECTOR_INTELLIGENCE_AND_NETWORK.md) for model versions, eligibility and local verification status.

# Conclusion

The Prospector is designed as a modern hockey intelligence platform rather than a traditional database application.

Its layered architecture enables independent evolution of the user interface, API, analytics, data services, and governance while supporting long-term platform growth.
