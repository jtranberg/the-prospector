# The Prospector

![App Intelligence](https://img.shields.io/badge/Built%20by-App%20Intelligence-blue?style=for-the-badge&logo=github)

![Integration Tests](https://img.shields.io/badge/Focused%20Regression-Local%20Pass-success?style=flat-square)

![Version](https://img.shields.io/badge/version-2.0%20Professional-blue?style=flat-square)
![Status](https://img.shields.io/badge/status-Active%20Development-brightgreen?style=flat-square)
![Database](https://img.shields.io/badge/database-261K%2B%20Athletes-success?style=flat-square)
![Coverage](https://img.shields.io/badge/coverage-109%20Countries-blueviolet?style=flat-square)

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white&style=flat-square)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?logo=node.js&logoColor=white&style=flat-square)
![MongoDB](https://img.shields.io/badge/MongoDB-Three%20Logical%20Databases-47A248?logo=mongodb&logoColor=white&style=flat-square)

![Security](https://img.shields.io/badge/Security-Prior%20Production%20Verification-success?style=flat-square)
![Architecture](https://img.shields.io/badge/Architecture-Multi--Tenant-555?style=flat-square)

![Documentation](https://img.shields.io/badge/Documentation-Engineering%20Guides-blue?style=flat-square)
![Documentation Status](https://img.shields.io/badge/Documentation-Dec%202026%20Update-blue?style=flat-square)

![License](https://img.shields.io/badge/license-Proprietary-red?style=flat-square)
![Maintained](https://img.shields.io/badge/Maintained-Yes-success?style=flat-square)

## Engineering Snapshot



<p align="center">
  <a href="docs/ABOUT.md">
    <img src="./public/prospectorHero.png" alt="The Prospector" width="100%">
  </a>
</p>

<p align="center">
  <strong>
    Secure multi-tenant sports intelligence platform for athlete discovery, evaluation, analytics, visualization, and organizational decision making.
  </strong>
</p>

---
# Subscription tiers

- 261,000+ Athlete Records
- 109 Countries
- Multi-Tenant SaaS Architecture
- Secure JWT Authentication
- Stripe Subscription Billing
- Focused automated scoring, cache and network regression coverage
- Three logical database connections verified locally
- Prior Production Security Verification


# Enterprise Sports Intelligence Platform

The Prospector is a secure, multi-tenant sports intelligence platform built for organizations, scouts, coaches, recruiters, athletes, and families to discover, evaluate, organize, and manage athlete intelligence through modern analytics, visualization, and enterprise-grade engineering.

Originally developed as a private hockey scouting advantage, The Prospector has evolved into a scalable Software-as-a-Service platform designed to support athlete intelligence workflows across multiple sports while maintaining a strong foundation of security, transparency, and responsible software engineering.

---

# Platform Overview

**Status**

 Active Development • Core Platform Live • December intelligence/network milestone locally verified

**Current Version**

2.0 Professional Edition

**Athlete Database**

261,000+ Records

**Coverage**

109 Countries

**Architecture**

React • Node.js • Express • MongoDB

**Deployment**

Netlify • Render

**Platform**

Multi-Tenant SaaS

**Maintained By**

App Intelligence

---

# Vision

To build the world's most trusted sports intelligence platform by transforming large volumes of athlete information into actionable insights while preserving the expertise, judgment, and experience of coaches, scouts, recruiters, and sports organizations.

---

# Mission

The Prospector exists to help organizations make better athlete evaluation decisions through:

* Reliable data
* Practical analytics
* Secure architecture
* Transparent engineering
* Responsible governance
* Exceptional user experience

Every feature is designed around a simple principle:

> Better information enables better decisions.

---

# Platform Pillars

## Intelligence

The Prospector aggregates athlete information into a centralized intelligence platform designed for search, discovery, evaluation, and long-term athlete management.

Current capabilities include:

* Global athlete database
* Professional player profiles
* Data enrichment
* Fast search
* Analytics dashboards
* Geographic intelligence
* Versioned Prospector Score: skater screening and separate goaltender beta
* Interactive visualization

---

## Trust

Trust is treated as a platform feature rather than an afterthought.

Current platform protections include:

* JWT authentication
* Role-based authorization
* Workspace security
* DTO response serialization
* Three logical MongoDB stores (athletes, identity, optional network)
* Prior production security verification (historical scope)
* Helmet security headers
* Input validation
* Secure REST APIs
* Comprehensive Trust Center documentation

---

## Platform

The Prospector is engineered as a scalable SaaS platform rather than a single-purpose application.

Current platform capabilities include:

* Multi-tenant workspaces
* Organization management
* Family dashboards
* Secure authentication
* Role-based permissions
* Player profile management
* REST API architecture
* Modular frontend architecture
* Extensible backend services
* Role-guided player invitations and consent-backed Genesis contributor attribution
* Prospector Network: adult official-profile follow/unfollow and aggregate editorial milestones (locally verified)

The architecture is designed to support future expansion across additional sports without fundamental platform redesign.

# Core Platform Capabilities

## Global Athlete Intelligence

The Prospector provides fast access to a continuously growing athlete intelligence database.

Current capabilities include:

* 261,000+ athlete records
* Coverage across 109 countries
* High-performance database search
* Professional athlete profiles
* Prospect enrichment
* League intelligence
* Team intelligence
* Manual scouting notes
* Organization workspaces

---

## Analytics

The platform transforms raw athlete information into actionable intelligence through interactive dashboards and visual reporting.

Current analytics include:

* Athlete database metrics
* Country distribution
* Position analysis
* Versioned Prospector Score: skater screening and separate goaltender beta
* Recruiting intelligence
* Performance metrics
* Pipeline summaries
* Geographic visualization

Analytics are designed to support both day-to-day scouting activities and long-term organizational planning.

---

## Visualization

The Prospector emphasizes clear, information-rich presentation.

Visualization features include:

* Interactive world map
* Professional athlete cards
* Dashboard summaries
* Search visualization
* Responsive user interface
* Mobile-friendly layouts

Digital player cards support export. The locally verified Network panel is separate from the exported card; network milestone cards and collaborative reporting remain future work.

---

# Platform Architecture

The Prospector is built as a modern Software-as-a-Service platform using a modular architecture that separates presentation, business logic, identity, and data services.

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

This architecture allows each layer of the platform to evolve independently while maintaining clear boundaries between user identity, application logic, and athlete intelligence data.

---

# Technology Stack

## Frontend

* React 19
* Vite
* React Router
* Responsive CSS
* Recharts

---

## Backend

* Node.js
* Express
* REST APIs
* JWT Authentication
* Middleware-based Authorization

---

## Databases

### Prospect Database

Stores athlete intelligence, enrichment data, scouting metrics, and analytics.

### Identity Database

Stores users, workspaces, authentication, authorization, branding, and platform settings.

### Network Database

Stores unique, explicit account-to-athlete follow relationships and supports aggregate network reach. The optional connection is isolated from the core athlete and identity databases. Member-only counts below five are grouped; youth and unknown-age profiles are excluded.

See [Prospector Score and Prospector Network](docs/PROSPECTOR_INTELLIGENCE_AND_NETWORK.md) for versioned models, privacy boundaries, milestones and validation status.

Separating identity, athlete intelligence and community engagement improves maintainability and keeps their distinct meanings explicit.

---

# Security

Security is integrated throughout the platform architecture rather than added after development.

Current protections include:

* JWT authentication
* Role-based authorization
* Workspace ownership validation
* Admin-only operational endpoints
* DTO response serialization
* Protected synchronization routes
* Protected diagnostic endpoints
* Helmet security headers
* Input validation
* Consistent API error handling
* Secure production deployment
* Dual database separation

---

# Production Security Verification

The Prospector includes an internal production security verification process used before major releases.

Verification currently covers:

* Authentication
* Authorization
* JWT validation
* Role escalation attempts
* Protected route enforcement
* HTTP method validation
* Input validation
* Response sanitization
* Information disclosure testing
* Administrative endpoint protection
* MongoDB document exposure
* Production deployment verification

Earlier production security verification is documented separately. Each new release requires focused remediation and live verification before it can claim production validation.

See **SECURITY_VERIFICATION.md** for the complete verification report.

---

# Internal Engineering Standards

Development follows a documented engineering workflow designed to improve quality, maintainability, and long-term platform stability.

Engineering principles include:

* Clear separation of responsibilities
* Security by design
* Automated integration testing
* Regression validation
* Consistent API design
* Reusable service architecture
* Defensive input validation
* Response sanitization
* Incremental delivery
* Production verification before release

These standards are applied across frontend development, backend services, database design, and deployment workflows.

---

# Trust Center

The repository includes a comprehensive Trust Center documenting how the platform is designed, secured, and maintained.

Topics include:

* About
* Security
* Privacy
* Responsible Engineering
* Data Sources
* Compliance
* Accessibility
* Terms of Service
* Release Notes
* System Architecture

The Trust Center provides transparency for organizations evaluating the platform and serves as the foundation for future enterprise adoption.


# Repository Documentation

The `/docs` directory contains the complete platform documentation, technical standards, governance, and engineering references.

| Document                 | Purpose                                                         |
| ------------------------ | --------------------------------------------------------------- |
| README.md                | Platform overview                                               |
| ABOUT.md                 | Product overview                                                |
| SYSTEM_ARCHITECTURE.md   | Platform architecture and system design                         |
| SECURITY.md              | Security practices and platform protections                     |
| SECURITY_VERIFICATION.md | Production security testing, remediation, and live verification |
| PRIVACY_POLICY.md        | Privacy commitments                                             |
| DATA_SOURCES.md          | Athlete data transparency                                       |
| COMPLIANCE.md            | Standards and governance                                        |
| ACCESSIBILITY.md         | Accessibility commitments                                       |
| RESPONSIBLE_AI.md        | Future AI governance framework                                  |
| TERMS_OF_SERVICE.md      | Platform terms                                                  |
| RELEASE_NOTES.md         | Product release history                                         |
| CHANGELOG.md             | Development history                                             |
| [PROSPECTOR_INTELLIGENCE_AND_NETWORK.md](docs/PROSPECTOR_INTELLIGENCE_AND_NETWORK.md) | Position-specific scoring, network reach and validation status |
| [Product roadmap](#product-roadmap) | Product roadmap |
| CONTRIBUTING.md          | Engineering workflow and contribution standards                 |
| LICENSE.md               | Licensing information                                           |

The documentation is maintained alongside the codebase to ensure architectural decisions, security practices, and platform capabilities remain transparent and current.

---

# Product Roadmap

Version 2 establishes the technical foundation for long-term platform growth.

Current development priorities include:

* Historical validation and league/age/position calibration for scoring
* Dedicated goaltender evaluation and separate recruiting analytics
* Network rollout, privacy review and persistence verification
* Consent-backed connections and longitudinal Network Momentum
* Team collaboration and expanded data integrations
* Organization branding, athlete profile and administrative tools

Future platform initiatives include:

* AI-assisted scouting reports
* Natural language athlete search
* Athlete comparison engine
* Organization knowledge base
* Intelligent scouting workflows
* Additional sports support
* Public developer API
* Enterprise reporting

Every roadmap initiative is evaluated against the platform's core principles of security, maintainability, and long-term value.

---

# Engineering Philosophy

The Prospector is developed using an engineering-first approach that emphasizes quality, maintainability, and responsible software design.

Core principles include:

* Build for long-term sustainability.
* Design security into every layer.
* Prefer clarity over unnecessary complexity.
* Keep platform architecture modular.
* Validate before trusting.
* Protect user and organizational data.
* Document important decisions.
* Improve continuously through testing and iteration.

Every feature should make the platform more reliable, more maintainable, and more valuable for the organizations that depend on it.

---

# Development Workflow

The platform follows a structured engineering workflow throughout development.

1. Design the feature.
2. Implement the solution.
3. Validate functionality.
4. Perform security verification.
5. Deploy to production.
6. Execute live production testing.
7. Document findings.
8. Record release notes.

This workflow promotes consistent quality while reducing the likelihood of regressions during future development.

---

# Current Platform Status

| Area                             | Status |
| -------------------------------- | :----: |
| Athlete Database                 |    ✅   |
| Global Search                    |    ✅   |
| Athlete Profiles                 |    ✅   |
| Analytics Dashboards             |    ✅   |
| Interactive World Map            |    ✅   |
| Multi-Workspace SaaS             |    ✅   |
| JWT Authentication               |    ✅   |
| Role-Based Authorization         |    ✅   |
| REST API                         |    ✅   |
| Trust Center                     |    ✅   |
| Production Security Verification |    ✅   |
| Organization Management          |   🚧   |
| Digital Athlete Card Export      |   🚧   |
| Team Collaboration               |   🚧   |
| AI-Assisted Intelligence         |   🚧   |
| Multi-Sport Expansion            |   🚧   |

---

# Automated Integration Testing

The Prospector includes a growing automated integration test suite built with **Vitest** and **Supertest** to validate production-critical workflows before deployment.

Current automated coverage includes:

* Authentication
* Authorization
* Workspace management
* Role-based permissions
* Ambassador administration
* Stripe billing
* Subscription lifecycle
* Prospect APIs
* Health endpoints
* Database validation
* Error handling
* Security edge cases

December 28, 2026 development validation

* Focused skater, goalie, MongoDB parity, dashboard cache, network policy and network API checks passed in local reported runs.
* Production builds completed locally; core database and optional network connection startup verified locally.
* Historical full-suite counts remain in their dated release records. A fresh full-suite and production verification are required for the new release.

Every release requires automated regression testing and live production verification before it is represented as production validated.

# Why The Prospector

The Prospector was created to demonstrate that modern sports intelligence software can combine professional engineering practices with practical tools that support real decision making.

The platform is built around three guiding principles.

## Intelligence

Transform athlete information into actionable insights through structured data, analytics, and visualization.

## Trust

Provide transparency through documented architecture, secure engineering practices, governance, and production verification.

## Platform

Build a scalable foundation capable of supporting organizations, additional sports, future intelligence capabilities, and long-term product evolution.

These principles guide every architectural decision and every new feature added to the platform.

---

# Contributing

Development standards, coding conventions, documentation requirements, and engineering practices are described in **CONTRIBUTING.md**.

Contributors are encouraged to maintain consistency with the platform's architecture, security standards, and documentation philosophy.

---

# License

Copyright © 2026 App Intelligence.

All rights reserved.

This repository contains proprietary software and documentation developed by App Intelligence.

Unauthorized copying, distribution, modification, or commercial use is prohibited except where expressly permitted by the project owner.

See **LICENSE.md** for complete licensing information.
