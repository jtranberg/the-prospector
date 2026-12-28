import { useEffect, useState } from "react";
import { cachedTotals, sharedRead } from "./dashboardSession";
import { loadPublicCounts } from "./liveProspects";
import { publicReadTime } from "./publicReadCache";

const format = new Intl.NumberFormat("en-CA");
const interval = 5 * 60_000;

function valid(data) {
  return (
    Number.isSafeInteger(data?.total) &&
    data.total > 0 &&
    Number.isSafeInteger(data.countries) &&
    data.countries > 0 &&
    data.countries <= data.total
  );
}

export function usePublicCounts() {
  const [counts, setCounts] = useState(() => cachedTotals()?.stats);
  useEffect(() => {
    let active = true;
    let timer;
    let busy = false;
    let next = 0;
    async function refresh() {
      if (document.hidden || !active || busy || Date.now() < next) return;
      clearTimeout(timer);
      busy = true;
      const cached = cachedTotals();
      const fresh = valid(cached?.stats);
      try {
        const data = fresh
          ? cached.stats
          : await sharedRead("public-counts", loadPublicCounts);
        if (active && valid(data)) setCounts(data);
      } catch {
        // Keep the last good numbers, or the non-numeric copy on first load.
      } finally {
        busy = false;
        const readTime = fresh ? cached.time : (publicReadTime("stats") ?? publicReadTime("counts"));
        const delay = readTime !== null
          ? Math.max(1000, readTime + interval - Date.now())
          : interval;
        next = Date.now() + delay;
        if (active) timer = setTimeout(refresh, delay + 1);
      }
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  return valid(counts)
    ? {
        total: format.format(counts.total),
        countries: format.format(counts.countries),
      }
    : null;
}
