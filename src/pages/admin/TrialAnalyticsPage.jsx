import EditorialAdminNav from "../../components/EditorialAdminNav";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";

import "./TrialAnalyticsPage.css";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:5050";

const STAGES = {
  registered: "Registered",
  trialing: "On trial",
  canceling: "Trial ending by cancellation",
  converted: "Paid after trial",
  ended: "Trial ended",
  unconfirmed: "History unconfirmed",
};

const ROLES = [
  "SCOUT",
  "PLAYER",
  "FAMILY",
  "MEDIA",
  "FAN",
  "TEAM",
];

const FEATURES = [
  ["player_search", "Searches"],
  ["player_profile_viewed", "Card views"],
  ["player_enriched", "Enrichments"],
  ["player_intel_saved", "Intel saves"],
  ["player_card_saved", "Fan card saves"],
  ["podcast_brief_opened", "Brief opens"],
  ["external_research_clicked", "Research clicks"],
];

function formatDate(value) {
  return value
    ? new Date(value).toLocaleString()
    : "Not recorded";
}

function summarizeActivity(groups = []) {
  const counts = Object.fromEntries(
    groups.map((group) => [
      group._id.eventName,
      group.count,
    ]),
  );

  const actions = groups.filter(
    (group) => group._id.eventName !== "app_open",
  );

  const firstAction = actions
    .map((group) => group.firstAt)
    .sort()[0];

  const lastActivity = groups
    .map((group) => group.lastAt)
    .sort()
    .at(-1);

  const activeDays = new Set(
    groups.flatMap((group) => group.days),
  ).size;

  const trialActions = actions.reduce(
    (sum, group) => sum + group.trialCount,
    0,
  );

  return {
    counts,
    firstAction,
    lastActivity,
    activeDays,
    trialActions,
  };
}

export default function TrialAnalyticsPage() {
  const { token, user } = useAuth();

  const isAdmin = user?.platformRole === "ADMIN";

  const [search, setSearch] = useState("");

  const [query, setQuery] = useState({
    search: "",
    stage: "all",
    role: "all",
    page: 1,
  });

  const [report, setReport] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!isAdmin || !token) {
      return;
    }

    const controller = new AbortController();

    async function loadReport() {
      setLoading(true);
      setError("");

      try {
        const parameters = new URLSearchParams(query);

        const response = await fetch(
          `${API_BASE}/api/admin/trial-analytics?${parameters}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
          },
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error ||
              "Could not load trial activity.",
          );
        }

        if (!controller.signal.aborted) {
          setReport(data);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err.message);
          setReport(null);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadReport();

    return () => controller.abort();
  }, [query, token, isAdmin, revision]);

  function updateFilter(key, value) {
    setQuery((current) => ({
      ...current,
      [key]: value,
      page: 1,
    }));
  }

  if (!isAdmin) {
    return (
      <main className="app-shell editorial-dashboard editorial-admin">
        <h1>Trial Activity</h1>
        <p>Administrator access is required.</p>
      </main>
    );
  }

  return (
    <main className="app-shell trial-analytics editorial-dashboard editorial-admin editorial-trial-admin">
      <EditorialAdminNav />
      <header className="editorial-operations-header">
        <p className="eyebrow">
          Platform administration
        </p>

        <h1>Trial Activity</h1>

        <p>
          See who signed up, what they tried, and
          whether their trial led to a payment.
        </p>

        <Link
          className="button-link secondary"
          to="/admin/subscriptions"
        >
          Manage Subscriptions
        </Link>
      </header>

      <section
        className="dashboard-card"
        aria-label="Trial activity filters"
      >
        <form
          className="trial-filters"
          onSubmit={(event) => {
            event.preventDefault();
            updateFilter("search", search);
          }}
        >
          <label>
            Name or email
            <input
              value={search}
              maxLength={100}
              onChange={(event) =>
                setSearch(event.target.value)
              }
            />
          </label>

          <label>
            Stage
            <select
              value={query.stage}
              onChange={(event) =>
                updateFilter(
                  "stage",
                  event.target.value,
                )
              }
            >
              <option value="all">
                All stages
              </option>

              {Object.entries(STAGES).map(
                ([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ),
              )}
            </select>
          </label>

          <label>
            Role
            <select
              value={query.role}
              onChange={(event) =>
                updateFilter(
                  "role",
                  event.target.value,
                )
              }
            >
              <option value="all">
                All roles
              </option>

              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </label>

          <button
            className="button-link"
            type="submit"
            disabled={loading}
          >
            Search
          </button>

          <button
            className="button-link secondary"
            type="button"
            disabled={loading}
            onClick={() =>
              setRevision((current) => current + 1)
            }
          >
            Refresh
          </button>
        </form>
      </section>

      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}

      <div role="status" aria-live="polite">
        {loading
          ? "Loading trial activity…"
          : report
            ? `${report.total} matching accounts`
            : ""}
      </div>

      {report && (
        <>
          <section
            className="trial-summary"
            aria-label="Matching account totals"
          >
            {Object.entries(STAGES).map(
              ([stage, label]) => (
                <div key={stage}>
                  <strong>
                    {report.counts[stage] || 0}
                  </strong>
                  <span>{label}</span>
                </div>
              ),
            )}
          </section>

          <p className="trial-note">
            Activity covers up to 180 days from when
            tracking was enabled and requires analytics
            consent. No recorded activity can mean consent
            was declined, tracking was blocked, or no
            activity was captured. Login and billing dates
            are recorded separately.
          </p>

          <p className="trial-note">
            Paid after trial means a positive Stripe
            invoice payment was confirmed at or after
            the recorded trial end. It does not indicate
            current subscription status.
          </p>

          <div
            className="trial-table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Scrollable trial account report"
            aria-busy={loading}
          >
            <table>
              <caption>
                Accounts and observed product activity
              </caption>

              <thead>
                <tr>
                  <th scope="col">Account</th>
                  <th scope="col">
                    Trial and payment
                  </th>
                  <th scope="col">Engagement</th>
                  <th scope="col">Feature use</th>
                </tr>
              </thead>

              <tbody>
                {report.users.map((account) => {
                  const activity = summarizeActivity(
                    account.activity,
                  );

                  return (
                    <tr key={account._id}>
                      <td>
                        <strong>{account.name}</strong>

                        <span>{account.email}</span>

                        <span>
                          {account.role ||
                            "Role not recorded"}
                        </span>

                        <span>
                          Joined:{" "}
                          {formatDate(account.createdAt)}
                        </span>

                        <span>
                          Last login:{" "}
                          {formatDate(account.lastLoginAt)}
                        </span>
                      </td>

                      <td>
                        <strong>
                          {STAGES[account.stage]}
                        </strong>

                        <span>
                          Current status:{" "}
                          {account.subscriptionStatus}
                        </span>

                        <span>
                          Trial start:{" "}
                          {formatDate(
                            account.trialStartedAt,
                          )}
                        </span>

                        <span>
                          Trial end:{" "}
                          {formatDate(
                            account.trialEndsAt,
                          )}
                        </span>

                        <span>
                          First payment:{" "}
                          {formatDate(account.firstPaidAt)}
                        </span>

                        <span>
                          Trial converted:{" "}
                          {formatDate(
                            account.trialConvertedAt,
                          )}
                        </span>

                        {account.cancellationRequestedAt && (
                          <span>
                            Cancellation first requested:{" "}
                            {formatDate(
                              account.cancellationRequestedAt,
                            )}
                          </span>
                        )}

                        {account.subscriptionCanceledAt && (
                          <span>
                            Subscription ended:{" "}
                            {formatDate(
                              account.subscriptionCanceledAt,
                            )}
                          </span>
                        )}
                      </td>

                      <td>
                        {activity.lastActivity ? (
                          <>
                            <span>
                              Last activity:{" "}
                              {formatDate(
                                activity.lastActivity,
                              )}
                            </span>

                            <span>
                              First feature action:{" "}
                              {formatDate(
                                activity.firstAction,
                              )}
                            </span>

                            <span>
                              {activity.activeDays} active
                              days (UTC)
                            </span>

                            <span>
                              {activity.counts.app_open || 0}{" "}
                              recorded app opens
                            </span>

                            <span>
                              {activity.trialActions} feature
                              actions while on trial
                            </span>
                          </>
                        ) : (
                          <span>
                            No recorded activity
                          </span>
                        )}
                      </td>

                      <td>
                        {FEATURES.map(([key, label]) => (
                          <span key={key}>
                            {label}:{" "}
                            {activity.counts[key] || 0}
                          </span>
                        ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {!report.users.length && (
              <p>
                No accounts match these filters.
              </p>
            )}
          </div>

          <nav
            className="trial-pagination"
            aria-label="Trial account pages"
          >
            <button
              className="button-link secondary"
              disabled={loading || query.page <= 1}
              onClick={() =>
                setQuery((current) => ({
                  ...current,
                  page: current.page - 1,
                }))
              }
            >
              Previous
            </button>

            <span>
              Page {report.page} of {report.pages}
            </span>

            <button
              className="button-link secondary"
              disabled={
                loading ||
                query.page >= report.pages
              }
              onClick={() =>
                setQuery((current) => ({
                  ...current,
                  page: current.page + 1,
                }))
              }
            >
              Next
            </button>
          </nav>
        </>
      )}
    </main>
  );
}