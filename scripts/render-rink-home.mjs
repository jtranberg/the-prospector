import { createServer } from "vite";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";

// Use the real landing component and its real copy, rather than displaying
// an unrelated SEO document until the client application has booted.
export async function renderRinkHome() {
  const vite = await createServer({
    mode: "production",
    appType: "custom",
    server: { middlewareMode: true, watch: null, hmr: false },
    logLevel: "error",
  });
  try {
    const { default: RinkHome } = await vite.ssrLoadModule("/src/pages/RinkHome.jsx");
    return renderToStaticMarkup(
      React.createElement(MemoryRouter, { initialEntries: ["/"] },
        React.createElement(RinkHome, { initialMarkup: true, onClassic: () => {} }),
      ),
    );
  } finally {
    await vite.close();
  }
}
