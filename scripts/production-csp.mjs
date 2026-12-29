// Report-only until production registration, billing, image/media and card
// export flows are verified. Keep remote origins specific to their purpose.
export const productionReportOnlyCsp = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "script-src 'self' https://www.googletagmanager.com https://challenges.cloudflare.com",
  "script-src-attr 'none'",
  "connect-src 'self' https://the-prospector.onrender.com https://in.heycatch.ai https://www.googletagmanager.com https://*.google-analytics.com https://*.google.com",
  "img-src 'self' data: blob: https://flagcdn.com https://www.googletagmanager.com https://*.google-analytics.com",
  // React uses dynamic inline styles; this allowance is for CSS, not JS.
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "frame-src 'self' https://challenges.cloudflare.com https://www.youtube-nocookie.com",
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "form-action 'self'",
].join("; ");
