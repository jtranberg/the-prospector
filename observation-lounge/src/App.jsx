import { useCallback, useEffect, useMemo, useState } from "react";

import "./App.css";

import { fetchProspectorHealth } from "./services/healthService";

import {
  historyProcessor,
  incidentProcessor,
  metricsProcessor,
  observationEngine,
} from "./engine";

import {
  APPLICATION_CONNECTION_STATUS,
  getApplications,
} from "./engine/registry/applicationRegistry";

import {
  EVENT_SEVERITY,
  EVENT_SOURCES,
  EVENT_TYPES,
} from "./engine/types/eventTypes";

/**
 * ------------------------------------------------------------------
 * Observation Lounge
 * Main Application Dashboard
 * ------------------------------------------------------------------
 *
 * React is responsible only for:
 * - Requesting current health information
 * - Publishing normalized events into the Observation Engine
 * - Subscribing to processor state
 * - Rendering the dashboard
 *
 * Operational decisions such as incident detection and event history
 * are handled by the Observation Engine processors.
 * ------------------------------------------------------------------
 */

/**
 * Applications that have not yet been connected to the platform.
 */

/**
 * Formats an operational timestamp for display.
 *
 * @param {Date|string|null} date
 * @returns {string}
 */
function formatCheckedAt(date) {
  if (!date) {
    return "Never";
  }

  const parsedDate = date instanceof Date ? date : new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Unknown";
  }

  return new Intl.DateTimeFormat("en-CA", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
  }).format(parsedDate);
}

/**
 * Converts uptime seconds into a readable duration.
 *
 * @param {number|null|undefined} totalSeconds
 * @returns {string}
 */
function formatUptime(totalSeconds) {
  if (
    totalSeconds == null ||
    !Number.isFinite(totalSeconds) ||
    totalSeconds < 0
  ) {
    return "Unknown";
  }

  const seconds = Math.floor(totalSeconds);

  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);
  const remainingSeconds = seconds % 60;

  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m`;
  }

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }

  if (minutes > 0) {
    return `${minutes}m ${remainingSeconds}s`;
  }

  return `${remainingSeconds}s`;
}

/**
 * Maps operational statuses to CSS classes.
 *
 * @param {string} status
 * @returns {string}
 */
function getStatusClass(status) {
  switch (status) {
    case "Healthy":
      return "healthy";

    case "Degraded":
      return "degraded";

    case "Offline":
      return "offline";

    case "Checking":
      return "checking";

    default:
      return "unknown";
  }
}

/**
 * Formats API response time.
 *
 * @param {number|null|undefined} responseTime
 * @returns {string}
 */
function formatResponseTime(responseTime) {
  return responseTime != null ? `${responseTime} ms` : "—";
}

/**
 * Returns the status represented by an engine event.
 *
 * Health events carry their status inside the event payload.
 *
 * @param {object} event
 * @returns {string}
 */
function getEventStatus(event) {
  if (event.type === EVENT_TYPES.HEALTH_CHECK) {
    return event.payload?.status || "Unknown";
  }

  if (event.type === EVENT_TYPES.INCIDENT_OPENED) {
    return "Opened";
  }

  if (event.type === EVENT_TYPES.INCIDENT_RESOLVED) {
    return "Resolved";
  }

  return event.severity || "Info";
}

/**
 * Creates a readable event-stream label.
 *
 * @param {object} event
 * @returns {string}
 */
function getEventLabel(event) {
  if (event.type === EVENT_TYPES.HEALTH_CHECK) {
    return `${event.application} health check`;
  }

  if (event.type === EVENT_TYPES.INCIDENT_OPENED) {
    return `${event.application} incident opened`;
  }

  if (event.type === EVENT_TYPES.INCIDENT_RESOLVED) {
    return `${event.application} incident resolved`;
  }

  return event.message || event.type;
}

/**
 * Determines the CSS status class for an event.
 *
 * @param {object} event
 * @returns {string}
 */
function getEventStatusClass(event) {
  if (event.type === EVENT_TYPES.HEALTH_CHECK) {
    return getStatusClass(event.payload?.status);
  }

  if (event.type === EVENT_TYPES.INCIDENT_OPENED) {
    return "offline";
  }

  if (event.type === EVENT_TYPES.INCIDENT_RESOLVED) {
    return "healthy";
  }

  switch (event.severity) {
    case EVENT_SEVERITY.CRITICAL:
    case EVENT_SEVERITY.HIGH:
      return "offline";

    case EVENT_SEVERITY.MEDIUM:
      return "degraded";

    default:
      return "unknown";
  }
}

export default function App() {
  /**
   * Latest health result used by the Prospector application card.
   */
  const [prospector, setProspector] = useState({
    name: "Prospector",
    status: "Checking",
    responseTime: null,
    database: "Checking",
    service: "The Prospector API",
    environment: "Unknown",
    version: "Unknown",
    uptimeSeconds: null,
    checkedAt: null,
    error: null,
  });

  const [metricsState, setMetricsState] = useState(() =>
    metricsProcessor.getState(),
  );

  /**
   * React receives event history from the History Processor.
   */
  const [historyState, setHistoryState] = useState(() =>
    historyProcessor.getState(),
  );

  /**
   * React receives incident state from the Incident Processor.
   */
  const [incidentState, setIncidentState] = useState(() =>
    incidentProcessor.getState(),
  );

  /**
   * Controls the manual refresh button.
   */
  const [refreshing, setRefreshing] = useState(false);

  /**
   * Publish one normalized health result into the engine.
   *
   * History and incident processors independently react to this event.
   */
  const publishHealthResult = useCallback((result) => {
    observationEngine.publish({
      type: EVENT_TYPES.HEALTH_CHECK,
      application: result.name || "Prospector",
      source: EVENT_SOURCES.API,
      severity:
        result.status === "Offline"
          ? EVENT_SEVERITY.HIGH
          : result.status === "Degraded"
            ? EVENT_SEVERITY.MEDIUM
            : EVENT_SEVERITY.INFO,
      message: `Prospector health check: ${result.status}`,
      payload: result,
      timestamp: result.checkedAt || new Date(),
    });
  }, []);

  /**
   * Static application configuration supplied by the registry.
   *
   * Runtime health information will be merged into these records below.
   */
  const registeredApplications = useMemo(() => getApplications(), []);

  /**
   * Request current Prospector health and publish the result.
   *
   * @param {object} options
   * @param {boolean} options.manual
   */
  const checkProspectorHealth = useCallback(
    async ({ manual = false } = {}) => {
      try {
        if (manual) {
          setRefreshing(true);
        }

        const result = await fetchProspectorHealth();

        setProspector(result);
        publishHealthResult(result);
      } catch (error) {
        /**
         * The health service normally returns an Offline object itself.
         * This fallback protects against an unexpected service failure.
         */
        const fallbackResult = {
          name: "Prospector",
          status: "Offline",
          responseTime: null,
          database: "Unknown",
          service: "The Prospector API",
          environment: "Unknown",
          version: "Unknown",
          uptimeSeconds: null,
          checkedAt: new Date(),
          error: error.message || "Unexpected health-check failure",
        };

        setProspector(fallbackResult);
        publishHealthResult(fallbackResult);
      } finally {
        if (manual) {
          setRefreshing(false);
        }
      }
    },
    [publishHealthResult],
  );

  /**
   * Subscribe React to engine processor state.
   *
   * The processors own the operational state.
   * React receives updates and renders them.
   */
  useEffect(() => {
    const unsubscribeHistory = historyProcessor.subscribe((nextState) => {
      setHistoryState(nextState);
    });

    const unsubscribeIncidents = incidentProcessor.subscribe((nextState) => {
      setIncidentState(nextState);
    });

    const unsubscribeMetrics = metricsProcessor.subscribe((nextState) => {
      setMetricsState(nextState);
    });

    return () => {
      unsubscribeHistory();
      unsubscribeIncidents();
      unsubscribeMetrics();
    };
  }, []);

  /**
   * Begin health monitoring when the dashboard mounts.
   *
   * The first check and recurring checks are scheduled through browser
   * timers so state is not changed synchronously in the Effect body.
   */
  useEffect(() => {
    const initialCheckId = window.setTimeout(() => {
      void checkProspectorHealth();
    }, 0);

    const intervalId = window.setInterval(() => {
      void checkProspectorHealth();
    }, 30_000);

    return () => {
      window.clearTimeout(initialCheckId);
      window.clearInterval(intervalId);
    };
  }, [checkProspectorHealth]);

  /**
   * Current complete fleet.
   */
  /**
   * Merge registry configuration with live operational state.
   *
   * Prospector currently has a live health integration.
   * Other applications remain registered but not yet connected.
   */
  const applications = useMemo(
    () =>
      registeredApplications.map((application) => {
        /**
         * Merge the live Prospector result into its registry record.
         */
        if (application.id === "prospector") {
          return {
            ...application,
            ...prospector,
            id: application.id,
            name: application.name,
            service: prospector.service || application.service,
          };
        }

        /**
         * Convert unconnected registry entries into the shape expected
         * by the application fleet cards.
         */
        return {
          ...application,
          status:
            application.connectionStatus ===
            APPLICATION_CONNECTION_STATUS.CONNECTED
              ? "Checking"
              : application.connectionStatus,
          responseTime: null,
          uptimeSeconds: null,
          checkedAt: null,
          error: null,
        };
      }),
    [prospector, registeredApplications],
  );

  /**
   * Processor-owned operational data.
   */
  const healthHistory = historyState.events;
  const incidents = incidentState.incidents;
  const openIncidents = incidentState.open;

  /**
   * Fleet health metrics.
   */
  const healthyApplications = applications.filter(
    (application) => application.status === "Healthy",
  ).length;

  const degradedApplications = applications.filter(
    (application) => application.status === "Degraded",
  ).length;

  const offlineApplications = applications.filter(
    (application) => application.status === "Offline",
  ).length;

  const applicationsNeedingAttention =
    degradedApplications + offlineApplications;

  /**
   * Calculate the average health-check response time from engine events.
   */
  const averageSessionResponse = metricsState.health.averageResponseTime;

  const overallHealthy = prospector.status === "Healthy";

  /**
   * Header status message.
   */
  const systemStatusLabel = useMemo(() => {
    switch (prospector.status) {
      case "Healthy":
        return "Prospector online";

      case "Degraded":
        return "Prospector degraded";

      case "Offline":
        return "Prospector offline";

      default:
        return "Checking Prospector";
    }
  }, [prospector.status]);

  return (
    <main className="lounge-shell">
      {/* Observation Lounge header */}
      <header className="lounge-header">
        <div className="lounge-brand">
          <img
            src="/observation-lounge.png"
            alt="Observation Lounge"
            className="lounge-logo"
          />

          <div>
            <p className="eyebrow">Operational Intelligence Platform's</p>

            <h1>OBSERVATION LOUNGE</h1>

            <p className="subtitle">
              Mission control for your production applications. Observe. Detect.
              Respond.
            </p>
          </div>
        </div>

        <div
          className={`system-status ${
            overallHealthy ? "system-status-healthy" : "system-status-warning"
          }`}
        >
          <span className="status-dot" />
          {systemStatusLabel}
        </div>
      </header>

      {/* Fleet summary */}
      <section className="summary-grid" aria-label="Fleet health summary">
        <article className="metric-card">
          <span>Applications</span>
          <strong>{applications.length}</strong>
        </article>

        <article className="metric-card">
          <span>Healthy</span>
          <strong>{healthyApplications}</strong>
        </article>

        <article className="metric-card">
          <span>Needs attention</span>
          <strong>{applicationsNeedingAttention}</strong>
        </article>

        <article className="metric-card">
          <span>Average response</span>
          <strong>{formatResponseTime(averageSessionResponse)}</strong>
        </article>

        <article className="metric-card">
          <span>Open incidents</span>
          <strong>{openIncidents}</strong>
        </article>
      </section>

      {/* Application fleet cards */}
      <section className="panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Fleet status</p>

            <h2>Applications</h2>
          </div>

          <button
            className="refresh-button"
            type="button"
            onClick={() => {
              void checkProspectorHealth({
                manual: true,
              });
            }}
            disabled={refreshing}
          >
            {refreshing ? "Checking..." : "Refresh health"}
          </button>
        </div>

        <div className="application-grid">
          {applications.map((application) => {
            const statusClass = getStatusClass(application.status);

            return (
              <article className="application-card" key={application.id}>
                <div className="application-topline">
                  <h3>{application.name}</h3>

                  <span className={`status-badge ${statusClass}`}>
                    {application.status}
                  </span>
                </div>

                <dl>
                  <div>
                    <dt>Service</dt>
                    <dd>{application.service || "Unknown"}</dd>
                  </div>

                  <div>
                    <dt>Response</dt>
                    <dd>{formatResponseTime(application.responseTime)}</dd>
                  </div>

                  <div>
                    <dt>Database</dt>
                    <dd>{application.database || "Unknown"}</dd>
                  </div>

                  <div>
                    <dt>Environment</dt>
                    <dd>{application.environment || "Unknown"}</dd>
                  </div>
                  <div>
                    <dt>Backend</dt>
                    <dd>{application.deploymentProvider || "Unknown"}</dd>
                  </div>

                  <div>
                    <dt>Frontend</dt>
                    <dd>{application.frontendProvider || "Unknown"}</dd>
                  </div>
                  <div>
                    <dt>Domain</dt>
                    <dd>{application.domain || "Not configured"}</dd>
                  </div>

                  <div>
                    <dt>Uptime</dt>
                    <dd>{formatUptime(application.uptimeSeconds)}</dd>
                  </div>

                  <div>
                    <dt>Last checked</dt>
                    <dd>{formatCheckedAt(application.checkedAt)}</dd>
                  </div>
                </dl>

                {application.error && (
                  <p className="application-error" role="alert">
                    {application.error}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Engine-managed incident centre */}
      <section className="panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Incident centre</p>

            <h2>Incidents</h2>
          </div>

          <span className="event-count">
            {incidentState.open} open · {incidentState.resolved} resolved
          </span>
        </div>

        <div className="incident-list">
          {incidents.length === 0 ? (
            <div className="event-empty">
              No incidents recorded during this session.
            </div>
          ) : (
            incidents.map((incident) => (
              <article className="incident-row" key={incident.id}>
                <div>
                  <strong>{incident.title}</strong>

                  <p>
                    {incident.application} ·{" "}
                    {formatCheckedAt(incident.openedAt)}
                    {incident.resolvedAt
                      ? ` · Resolved ${formatCheckedAt(incident.resolvedAt)}`
                      : ""}
                  </p>
                </div>

                <div className="incident-meta">
                  <span className={`severity-badge ${incident.severity}`}>
                    {incident.severity}
                  </span>

                  <span
                    className={`incident-status ${incident.status.toLowerCase()}`}
                  >
                    {incident.status}
                  </span>
                </div>
              </article>
            ))
          )}
        </div>
      </section>

      {/* Engine-managed event history */}
      <section className="panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Live activity</p>

            <h2>Event stream</h2>
          </div>

          <span className="event-count">
            {healthHistory.length} recent{" "}
            {healthHistory.length === 1 ? "event" : "events"}
          </span>
        </div>

        <div className="event-list">
          {healthHistory.length === 0 ? (
            <div className="event-empty">
              Waiting for the first engine event...
            </div>
          ) : (
            healthHistory.map((event) => {
              const eventStatus = getEventStatus(event);

              const eventStatusClass = getEventStatusClass(event);

              const responseTime =
                event.type === EVENT_TYPES.HEALTH_CHECK
                  ? event.payload?.responseTime
                  : null;

              return (
                <div className="event-row" key={event.id}>
                  <span>{formatCheckedAt(event.timestamp)}</span>

                  <strong>{getEventLabel(event)}</strong>

                  <em className={`event-status ${eventStatusClass}`}>
                    {eventStatus}

                    {responseTime != null ? ` · ${responseTime} ms` : ""}
                  </em>
                </div>
              );
            })
          )}
        </div>
      </section>
    </main>
  );
}
