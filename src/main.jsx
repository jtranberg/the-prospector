import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { analytics as heyCatch } from "@heycatch/sdk";

import App from "./App.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { analyticsAllowed, initializeAnalytics } from "./lib/analytics";

import "./index.css";

heyCatch.init({
  projectKey: "hck_pk_or3M1qzoWwL1nZNgqP400OKi7DP_1CNb",
  install: {
    framework: "vite-react",
    agent: "codex",
  },
  site: "landing",
  optOutCapturingByDefault: true,
  maskAllText: true,
  maskAllElementAttributes: true,
  beforeSend(event) {
    if (
      !analyticsAllowed() ||
      window.location.pathname !== "/" ||
      event.properties?.$pathname !== "/"
    ) {
      return null;
    }

    return event;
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