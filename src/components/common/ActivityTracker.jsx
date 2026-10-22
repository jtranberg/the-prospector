import { useEffect } from "react";
import { useLocation } from "react-router-dom";

import { useAuth } from "../../hooks/useAuth";
import { trackEvent } from "../../lib/analytics";

const SAFE_PATHS = [
  "/",
  "/register",
  "/login",
  "/dashboard",
  "/prospects",
  "/billing",
];

export default function ActivityTracker() {
  const { pathname } = useLocation();
  const { user } = useAuth();

  useEffect(() => {
    function recordVisit() {
      if (
        document.visibilityState === "hidden" ||
        user?.platformRole === "ADMIN"
      ) {
        return;
      }

      const safePath = SAFE_PATHS.includes(pathname)
        ? pathname
        : "/app";

      trackEvent("page_view", {
        page_path: safePath,
        context: pathname.split("/")[1],
      });

      if (user) {
        trackEvent("app_open");
      }
    }

    recordVisit();

    window.addEventListener(
      "prospector-consent-changed",
      recordVisit,
    );

    document.addEventListener(
      "visibilitychange",
      recordVisit,
    );

    return () => {
      window.removeEventListener(
        "prospector-consent-changed",
        recordVisit,
      );

      document.removeEventListener(
        "visibilitychange",
        recordVisit,
      );
    };
  }, [pathname, user]);

  return null;
}