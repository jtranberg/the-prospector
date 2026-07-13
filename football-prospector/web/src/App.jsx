import { useEffect, useState } from "react";

import "./App.css";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5060";

function formatHeight(totalInches) {
  const value = Number(totalInches);

  if (!Number.isFinite(value)) {
    return "Unavailable";
  }

  const feet = Math.floor(value / 12);
  const inches = value % 12;

  return `${feet}'${inches}"`;
}

function formatClassYear(value) {
  const labels = {
    1: "Freshman",
    2: "Sophomore",
    3: "Junior",
    4: "Senior",
    5: "Graduate",
  };

  return labels[value] || `Year ${value || "N/A"}`;
}

function RecruitingStars({ stars }) {
  const safeStars = Math.max(
    0,
    Math.min(Number(stars) || 0, 5),
  );

  return (
    <div
      className="star-row"
      aria-label={`${safeStars} star recruit`}
    >
      {Array.from({ length: 5 }, (_, index) => (
        <span
          key={index}
          className={
            index < safeStars
              ? "star active"
              : "star"
          }
        >
          ★
        </span>
      ))}
    </div>
  );
}

function DetailItem({ label, value }) {
  return (
    <div className="detail-item">
      <span>{label}</span>
      <strong>{value ?? "Unavailable"}</strong>
    </div>
  );
}

function ProspectCard({ prospect }) {
  if (!prospect) {
    return (
      <section className="empty-card">
        <h2>Select a football prospect</h2>
        <p>
          Search by player name, team, hometown, or position.
        </p>
      </section>
    );
  }

  const recruiting = prospect.recruiting;
  const measurements = prospect.currentMeasurements;
  const hometown = prospect.hometown;

  return (
    
    <article className="prospect-card">
      
      <header className="prospect-hero">
        <div className="player-mark">
          {prospect.position || "FB"}
        </div>

        <div className="hero-copy">
          <p className="eyebrow">
            United Sports Prospects
          </p>

          <h1>{prospect.name}</h1>

          <p className="player-line">
            {prospect.position || "Position unavailable"}
            {" • "}
            {prospect.currentTeam || "Team unavailable"}
          </p>

          <div className="hero-badges">
            <span>
              #{prospect.jersey ?? "—"}
            </span>

            <span>
              {formatClassYear(prospect.classYear)}
            </span>

            <span>
              {prospect.rosterYear || "Current"} Roster
            </span>
          </div>
        </div>

        <div className="ranking-block">
          {recruiting ? (
            <>
              <RecruitingStars stars={recruiting.stars} />

              <strong>
                {recruiting.nationalRanking
                  ? `National Rank #${recruiting.nationalRanking}`
                  : "Recruiting Profile"}
              </strong>

              <span>
                Rating{" "}
                {recruiting.rating ?? "Unavailable"}
              </span>
            </>
          ) : (
            <>
              <strong>Needs Enrichment</strong>
              <span>
                Recruiting profile not linked
              </span>
            </>
          )}
        </div>
      </header>

      <div className="card-grid">
        <section className="card-panel">
          <p className="section-label">Current Profile</p>

          <div className="detail-grid">
            <DetailItem
              label="Height"
              value={formatHeight(
                measurements?.heightInches,
              )}
            />

            <DetailItem
              label="Weight"
              value={
                measurements?.weightPounds
                  ? `${measurements.weightPounds} lb`
                  : "Unavailable"
              }
            />

            <DetailItem
              label="Position"
              value={prospect.position}
            />

            <DetailItem
              label="Current Team"
              value={prospect.currentTeam}
            />

            <DetailItem
              label="Class"
              value={formatClassYear(
                prospect.classYear,
              )}
            />

            <DetailItem
              label="Provider ID"
              value={prospect.providerId}
            />
          </div>
        </section>

        <section className="card-panel">
          <p className="section-label">Recruiting</p>

          {recruiting ? (
            <div className="detail-grid">
              <DetailItem
                label="Stars"
                value={`${recruiting.stars ?? 0} Star`}
              />

              <DetailItem
                label="National Rank"
                value={
                  recruiting.nationalRanking
                    ? `#${recruiting.nationalRanking}`
                    : "Unavailable"
                }
              />

              <DetailItem
                label="Rating"
                value={recruiting.rating}
              />

              <DetailItem
                label="Recruiting Class"
                value={recruiting.recruitingYear}
              />

              <DetailItem
                label="High School"
                value={recruiting.highSchool}
              />

              <DetailItem
                label="Original Commitment"
                value={recruiting.committedTo}
              />
            </div>
          ) : (
            <div className="missing-panel">
              <strong>
                Recruiting data is not available.
              </strong>

              <p>
                This player may be a walk-on, transfer,
                older recruit, or unmatched provider
                record.
              </p>
            </div>
          )}
        </section>

        <section className="card-panel wide-panel">
          <p className="section-label">Hometown</p>

          <div className="detail-grid hometown-grid">
            <DetailItem
              label="City"
              value={hometown?.city}
            />

            <DetailItem
              label="State"
              value={hometown?.state}
            />

            <DetailItem
              label="Country"
              value={hometown?.country}
            />

            <DetailItem
              label="County FIPS"
              value={hometown?.countyFIPS}
            />
          </div>

          {hometown?.latitude &&
          hometown?.longitude ? (
            <a
              className="map-link"
              href={`https://www.google.com/maps/search/?api=1&query=${hometown.latitude},${hometown.longitude}`}
              target="_blank"
              rel="noreferrer"
            >
              View hometown on Google Maps
            </a>
          ) : null}
        </section>
      </div>

      <footer className="card-footer">
        <span>
          Source: CollegeFootballData
        </span>

        <span>
          Last synced:{" "}
          {prospect.syncedAt
            ? new Date(
                prospect.syncedAt,
              ).toLocaleString()
            : "Unavailable"}
        </span>
      </footer>
    </article>
  );
}

export default function App() {
  const [query, setQuery] = useState("Damon Payne");
  const [submittedQuery, setSubmittedQuery] =
    useState("Damon Payne");

  const [prospects, setProspects] = useState([]);
  const [selectedProspect, setSelectedProspect] =
    useState(null);

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadStats() {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/football/prospects/stats`,
        );

        if (!response.ok) {
          return;
        }

        const data = await response.json();
        setStats(data);
      } catch {
        // The card can still load without stats.
      }
    }

    loadStats();
  }, []);

  useEffect(() => {
    async function loadProspects() {
      try {
        setLoading(true);
        setError("");

        const params = new URLSearchParams({
          q: submittedQuery,
          limit: "20",
        });

        const response = await fetch(
          `${API_BASE_URL}/api/football/prospects?${params}`,
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message ||
              data.error ||
              "Unable to load prospects",
          );
        }

        setProspects(data.prospects || []);
        setSelectedProspect(
          data.prospects?.[0] || null,
        );
      } catch (requestError) {
        setProspects([]);
        setSelectedProspect(null);
        setError(requestError.message);
      } finally {
        setLoading(false);
      }
    }

    loadProspects();
  }, [submittedQuery]);

  function handleSubmit(event) {
    event.preventDefault();

    const cleanQuery = query.trim();

    if (!cleanQuery) {
      return;
    }

    setSubmittedQuery(cleanQuery);
  }

  return (
  <main className="football-app">
    <section className="football-main-hero">
      <img
        src="/footballHero.png"
        alt="Football Prospector intelligence platform"
        className="football-main-hero-image"
      />
    </section>

    <section className="page-header">
      <div>
        <p className="eyebrow">
          Football Intelligence
        </p>

        <h1>Football Prospector</h1>

        <p>
          Search 2025 FBS rosters and recruiting
          histories.
        </p>
      </div>

      {stats ? (
        <div className="stats-row">
          <div>
            <strong>
              {stats.total?.toLocaleString()}
            </strong>
            <span>Prospects</span>
          </div>

          <div>
            <strong>{stats.teams}</strong>
            <span>Teams</span>
          </div>

          <div>
            <strong>
              {stats.recruitingEnriched?.toLocaleString()}
            </strong>
            <span>Enriched</span>
          </div>

          <div>
            <strong>
              {stats.enrichmentPercent}%
            </strong>
            <span>Coverage</span>
          </div>
        </div>
      ) : null}
    </section>

    <form
      className="search-bar"
      onSubmit={handleSubmit}
    >
      <input
        type="search"
        value={query}
        onChange={(event) =>
          setQuery(event.target.value)
        }
        placeholder="Search player, team, position, hometown..."
      />

      <button type="submit">
        Search Prospects
      </button>
    </form>

    {error ? (
      <p className="error-message">{error}</p>
    ) : null}

    <section className="workspace-grid">
      <aside className="result-panel">
        <div className="result-header">
          <h2>Results</h2>

          <span>
            {loading
              ? "Loading..."
              : prospects.length}
          </span>
        </div>

        <div className="result-list">
          {prospects.map((prospect) => (
            <button
              key={prospect.providerId}
              type="button"
              className={
                selectedProspect?.providerId ===
                prospect.providerId
                  ? "result-item active"
                  : "result-item"
              }
              onClick={() =>
                setSelectedProspect(prospect)
              }
            >
              <strong>{prospect.name}</strong>

              <span>
                {prospect.position || "—"}
                {" • "}
                {prospect.currentTeam || "—"}
              </span>

              <small>
                {prospect.recruiting
                  ? `${prospect.recruiting.stars || 0}-star recruit`
                  : "Needs enrichment"}
              </small>
            </button>
          ))}

          {!loading &&
          prospects.length === 0 ? (
            <p className="no-results">
              No matching prospects found.
            </p>
          ) : null}
        </div>
      </aside>

      <ProspectCard prospect={selectedProspect} />
    </section>
  </main>
);
}