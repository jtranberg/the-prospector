import { readPublic, peekPublicRead } from "./publicReadCache.js";
import { invalidateDashboardTotals } from "./dashboardSession.js";
import { invalidatePlayerPreviews } from "./returnPreview.js";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5050";

function prospectReadOptions() {
  const token = localStorage.getItem("prospector-auth-token");
  return token ? { headers: { Authorization: `Bearer ${token}` } } : {};
}

export async function loadProspects(limit = 100, page = 1) {
  const response = await fetch(
    `${API_BASE}/api/prospects?limit=${limit}&page=${page}`, prospectReadOptions()
  );

  if (!response.ok) {
    throw new Error("Mongo prospects unavailable");
  }

  const data = await response.json();



  return data.players || [];
}

export async function loadProspectById(id) {
  const response = await fetch(
    `${API_BASE}/api/prospects/${id}`, prospectReadOptions()
  );

  if (!response.ok) {
    throw new Error("Mongo prospect detail unavailable");
  }

  const data = await response.json();



  return data;
}

export async function searchProspects(q, limit = 100, page = 1, sort = "name") {
  const cleanQ = String(q || "").trim();

  const params = new URLSearchParams({
    q: cleanQ,
    limit: String(limit),
    page: String(page),
    sort,
  });

  const url = `${API_BASE}/api/prospects/search?${params.toString()}`;

  console.log("SEARCH TERM:", cleanQ);
  console.log("SEARCH URL:", url);

  const response = await fetch(url, prospectReadOptions());

  if (!response.ok) {
    const text = await response.text();

    console.error("SEARCH REQUEST FAILED:", {
      url,
      status: response.status,
      body: text,
    });

    throw new Error("Search unavailable");
  }

  const data = await response.json();



  return data;
}

export async function loadProspectPage({
  page = 1,
  limit = 50,
  sort = "points",
  q = "",
} = {}) {
  const cleanQuery = String(q || "").trim();

  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    sort,
  });

  if (cleanQuery) {
    params.set("q", cleanQuery);
  }

  const endpoint = cleanQuery
    ? "/api/prospects/search"
    : "/api/prospects";

  const url = `${API_BASE}${endpoint}?${params.toString()}`;

  console.log("LOADING PROSPECT PAGE FROM:", url);

  const response = await fetch(url, prospectReadOptions());

  if (!response.ok) {
    const text = await response.text();

    console.error("PROSPECT PAGE REQUEST FAILED:", {
      url,
      status: response.status,
      body: text,
    });

    throw new Error("Prospect page unavailable");
  }

  const data = await response.json();



  return data;
}

export async function enrichProspectById(id, token) {
  if (!token) throw new Error("Sign in to preserve an official record.");
  const response = await fetch(`${API_BASE}/api/prospects/enrich/${encodeURIComponent(id)}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    let message = data.error || "Prospect enrich unavailable";
    if (response.status === 429 && data.retryAfter) {
      const retry = new Date(data.retryAfter);
      if (Number.isFinite(retry.getTime())) message += ` Next available: ${retry.toLocaleString()}.`;
    }
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }

  invalidateDashboardTotals();
  invalidatePlayerPreviews();
  return data;
}

export function loadPublicCounts() {
  const stats = peekPublicRead("stats");
  if (stats) return Promise.resolve({ total: stats.total, countries: stats.countries });
  return readPublic("counts", fetchPublicCounts);
}

async function fetchPublicCounts() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${API_BASE}/api/prospects/stats?summary=counts`, {
      signal: controller.signal,
    });
    if (!response.ok) throw new Error("Public totals unavailable");
    const { total, countries } = await response.json();
    return { total, countries };
  } finally {
    clearTimeout(timer);
  }
}

export function loadProspectStats() {
  return readPublic("stats", fetchProspectStats);
}

async function fetchProspectStats() {
  const url = `${API_BASE}/api/prospects/stats`;

  console.log("LOADING PROSPECT STATS FROM:", url);

  const response = await fetch(url);

  if (!response.ok) {
    const text = await response.text();

    console.error("STATS REQUEST FAILED:", {
      url,
      status: response.status,
      body: text,
    });

    throw new Error("Stats unavailable");
  }

  // Whitelist public fields even when talking to an older API deployment.
  const { total, countries, uniqueIds, duplicateCount, source } = await response.json();
  return { total, countries, uniqueIds, duplicateCount, source };
}

export async function loadAdminEnrichmentCount(token) {
  if (!token) throw new Error("Authentication required");
  const response = await fetch(`${API_BASE}/api/prospects/stats/enrichment`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Enrichment stats unavailable");
  const { enriched } = await response.json();
  if (!Number.isSafeInteger(enriched) || enriched < 0) {
    throw new Error("Invalid enrichment count");
  }
  return enriched;
}

export function loadNationalityStats() {
  return readPublic("nationalities", fetchNationalityStats);
}

async function fetchNationalityStats() {
  const url = `${API_BASE}/api/prospects/stats/nationalities`;

  console.log("LOADING NATIONALITY STATS FROM:", url);

  const response = await fetch(url);

  if (!response.ok) {
    const text = await response.text();

    console.error("NATIONALITY STATS REQUEST FAILED:", {
      url,
      status: response.status,
      body: text,
    });

    throw new Error("Nationality stats unavailable");
  }

  const data = await response.json();

  console.log("NATIONALITY STATS RESPONSE:", data);

  return data.nationalities || [];
}

export function loadPositionStats() {
  return readPublic("positions", fetchPositionStats);
}

async function fetchPositionStats() {
  const url = `${API_BASE}/api/prospects/stats/positions`;

  console.log("LOADING POSITION STATS FROM:", url);

  const response = await fetch(url);

  if (!response.ok) {
    const text = await response.text();

    console.error("POSITION STATS REQUEST FAILED:", {
      url,
      status: response.status,
      body: text,
    });

    throw new Error("Position stats unavailable");
  }

  const data = await response.json();

  console.log("POSITION STATS RESPONSE:", data);

  return data.positions || [];
}

export function loadPipelineSummary() {
  return readPublic("pipeline", fetchPipelineSummary);
}

async function fetchPipelineSummary() {
  const url = `${API_BASE}/api/prospects/pipeline-summary`;

  console.log("LOADING PIPELINE SUMMARY FROM:", url);

  const response = await fetch(url);

  if (!response.ok) {
    const text = await response.text();

    console.error("PIPELINE SUMMARY REQUEST FAILED:", {
      url,
      status: response.status,
      body: text,
    });

    throw new Error("Pipeline summary unavailable");
  }

  const data = await response.json();

  console.log("PIPELINE SUMMARY RESPONSE:", data);

  return data;
}