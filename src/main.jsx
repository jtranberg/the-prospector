import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { analytics as heyCatch } from "@heycatch/sdk";

import App from "./App.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { analyticsAllowed, analyticsEnvironmentAllowed, initializeAnalytics } from "./lib/analytics";

import "./index.css";

const heyCatchAppPaths = new Set([
  "/login",
  "/register",
  "/dashboard",
  "/prospects",
  "/map",
  "/billing",
]);

if (analyticsEnvironmentAllowed()) heyCatch.init({
  projectKey: "hck_pk_or3M1qzoWwL1nZNgqP400OKi7DP_1CNb",
  install: {
    framework: "vite-react",
    agent: "codex",
  },
  optOutCapturingByDefault: true,
  maskAllText: true,
  maskAllElementAttributes: true,
  beforeSend(event) {
    const { pathname, origin, search, hash } = window.location;

    if (!analyticsAllowed() || event.properties?.$pathname !== pathname) {
      return null;
    }

    if (pathname === "/") {
      return event;
    }

    if (
      !heyCatchAppPaths.has(pathname) ||
      search ||
      hash ||
      !["$pageview", "$identify"].includes(event.event)
    ) {
      return null;
    }

    const properties = { ...event.properties };

    for (const key of Object.keys(properties)) {
      if (/url|referrer|referring_domain|title|pathname/i.test(key)) {
        delete properties[key];
      }
    }

    return {
      ...event,
      properties: {
        ...properties,
        $pathname: pathname,
        $current_url: `${origin}${pathname}`,
      },
    };
  },
});

initializeAnalytics();

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);