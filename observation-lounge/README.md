# Observation Lounge

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite)
![JavaScript](https://img.shields.io/badge/JavaScript-ES2024-F7DF1E?logo=javascript)
![Observation Engine](https://img.shields.io/badge/Architecture-Event--Driven-7C3AED)
![Monitoring](https://img.shields.io/badge/Platform-Operational%20Intelligence-0F766E)
![License](https://img.shields.io/badge/License-MIT-green)
![Architecture](https://img.shields.io/badge/Architecture-Observation%20Engine-1D4ED8)

![Observation Lounge Dashboard](./public/screenshot.png)

---
## Future Badges

![Health Monitoring](https://img.shields.io/badge/Health-Monitoring-22C55E)
![Incident Detection](https://img.shields.io/badge/Incidents-Automatic-E11D48)
![Metrics Engine](https://img.shields.io/badge/Metrics-Live-2563EB)
![Event Bus](https://img.shields.io/badge/Event%20Bus-Processor%20Architecture-9333EA)
![Application Registry](https://img.shields.io/badge/Application-Registry-F59E0B)

> **Operational Intelligence Platform for monitoring production applications, system health, performance, incidents, and live operational events.**

![Observation Lounge Dashboard](./public/screenshot.png)

---

## Overview

Observation Lounge is a centralized operations platform designed to monitor a fleet of production applications from one place.

It provides live health checks, performance metrics, event history, incident detection, and automatic recovery tracking through a reusable event-driven architecture.

The platform currently monitors **The Prospector API** and is structured to support additional applications and infrastructure services such as:

- Fan7
- Syndicator
- Snowman Utility
- Stripe
- MongoDB Atlas
- Render
- Netlify
- GitHub Actions
- Background jobs
- Deployment pipelines

---

## Current Capabilities

### Live Application Monitoring

Observation Lounge performs recurring health checks and displays:

- Current application status
- API response time
- Database connectivity
- Environment
- Backend provider
- Frontend provider
- Domain
- Server uptime
- Last checked time

### Automatic Incident Detection

The Incident Processor watches application status changes.

When a monitored application changes from:

```text
Healthy → Offline

or:

Healthy → Degraded

Observation Lounge automatically opens an incident.

When the application returns to:

Offline → Healthy

the incident is automatically resolved.

Operational Event Stream

Every event published through the Observation Engine is recorded in the live event stream.

Current event examples include:

Observation Engine started
Prospector health check
Prospector incident opened
Prospector incident resolved

Future events may include:

Stripe payment failed
Deployment completed
MongoDB latency increased
Customer sync failed
Background job completed
SSL certificate renewed
Session Metrics

The Metrics Processor currently tracks:

Total health checks
Healthy checks
Degraded checks
Offline checks
Average response time
Fastest response time
Slowest response time
Latest response time
Per-application performance metrics
Architecture

Observation Lounge uses an event-driven architecture.

Application Health Service
          ↓
Observation Engine
          ↓
Event Bus
          ↓
┌──────────────────────┐
│ History Processor    │
│ Incident Processor   │
│ Metrics Processor    │
└──────────────────────┘
          ↓
React Dashboard

React is responsible for requesting data and displaying state.

Operational logic is handled by the Observation Engine and its processors.

Observation Engine

The Observation Engine coordinates the platform.

Responsibilities include:

Starting and stopping the engine
Registering processors
Publishing normalized events
Routing events through the Event Bus
Protecting the platform from processor failures
Reporting engine statistics
Event Bus

The Event Bus is the central communication system.

Applications and services publish events without needing to know which processors will receive them.

Publisher
   ↓
Event Bus
   ├── History Processor
   ├── Incident Processor
   ├── Metrics Processor
   └── Future Alert Processor

This keeps the system modular and extensible.

Application Registry

The Application Registry is the source of truth for the monitored software fleet.

Each registered application can define:

Application ID
Name
Service
Description
Connection status
Environment
Health endpoint
Database provider
Deployment provider
Frontend provider
Domain
Performance thresholds
Additional metadata

Current registered applications:

Application	Status
Prospector	Connected
Fan7	Not connected
Syndicator	Not connected
Snowman Utility	Not connected
Project Structure
src/
├── engine/
│   ├── core/
│   │   ├── eventBus.js
│   │   └── observationEngine.js
│   │
│   ├── processors/
│   │   ├── historyProcessor.js
│   │   ├── incidentProcessor.js
│   │   └── metricsProcessor.js
│   │
│   ├── registry/
│   │   ├── applicationRegistry.js
│   │   └── registerApplications.js
│   │
│   ├── services/
│   │   └── eventFactory.js
│   │
│   ├── types/
│   │   └── eventTypes.js
│   │
│   └── index.js
│
├── services/
│   └── healthService.js
│
├── App.jsx
├── App.css
└── main.jsx
Technology
React
Vite
JavaScript
CSS
Event-driven architecture
Browser Fetch API
React Hooks
Extensible processor system
Local Development

Install dependencies:

npm install

Create a local environment file:

.env.local

Add the Prospector API URL:

VITE_PROSPECTOR_API_URL=http://localhost:5050

Start the application:

npm run dev

Observation Lounge will normally be available at:

http://localhost:5174

The exact port may vary if another Vite application is already running.

Production Environment

For production, configure:

VITE_PROSPECTOR_API_URL=https://the-prospector.onrender.com

Then create a production build:

npm run build

Preview the production build locally:

npm run preview
Health Endpoint

The currently monitored Prospector endpoint is:

GET /api/health

Example response:

{
  "ok": true,
  "service": "The Prospector API",
  "environment": "development",
  "database": "Connected",
  "uptimeSeconds": 57,
  "timestamp": "2026-07-24T04:10:31.403Z"
}

Observation Lounge converts this response into a normalized health event and publishes it through the Observation Engine.

Event Structure

All operational events are normalized before entering the engine.

Example:

{
  id: "event-id",
  type: "health.check",
  application: "Prospector",
  source: "api",
  severity: "info",
  message: "Prospector health check: Healthy",
  payload: {
    status: "Healthy",
    responseTime: 5,
    database: "Connected"
  },
  timestamp: new Date(),
  createdAt: new Date()
}
Event Types

Current event categories include:

health.*
incident.*
performance.*
billing.*
job.*
deployment.*
security.*
system.*

Examples:

health.check
health.offline
health.recovered
incident.opened
incident.resolved
billing.payment_failed
job.completed
deployment.failed
security.login_failed
system.error
Roadmap
Phase 1 — Observation Core
Application registry
Event factory
Event Bus
Observation Engine
Health monitoring
Event history
Performance metrics
Incident detection
Automatic incident resolution
Phase 2 — Operational Intelligence
Persistent operations database
Historical uptime reports
Response-time charts
Alert rules
Email notifications
Deployment tracking
Background job monitoring
Stripe billing events
MongoDB monitoring
SSL and domain monitoring
Phase 3 — Multi-Application Operations
Fan7 integration
Syndicator integration
Snowman Utility integration
Unified fleet health
Per-application detail views
Asset registry
Infrastructure monitoring
Environment separation
Phase 4 — AI Operations
Incident summaries
Root-cause suggestions
Anomaly detection
Performance trend analysis
Failure prediction
Automated postmortems
Operational recommendations
Product Direction

Observation Lounge is designed to become more than a dashboard.

It is evolving into a reusable operational intelligence platform capable of monitoring:

Applications
APIs
Databases
Payment systems
Deployments
Background jobs
Domains
SSL certificates
Cloud infrastructure
External integrations

The dashboard is one consumer of the Observation Engine.

Future consumers could include:

Command-line tools
Mobile dashboards
Slack alerts
Email reports
Public status pages
AI operations assistants
External APIs
Status

Observation Lounge currently supports:

Prospector health monitoring
Automatic outage detection
Automatic incident creation
Automatic recovery detection
Automatic incident resolution
Live event history
Session performance metrics
Application registry

The first full outage and recovery cycle has been successfully tested.

License

MIT


The screenshot path is correct for GitHub:

```markdown
![Observation Lounge Dashboard](./public/screenshot.png)