// Local development and production builds previewed on loopback never report.
export function isAnalyticsEnvironment({ production, hostname }) {
  return production && !/^(localhost|.*\.localhost|127\..*|\[?::1\]?)$/i.test(hostname);
}

// Wait for the authenticated account to be confirmed by the auth API.
// Never send events under an old identity after a token changes in another tab.
export function isAnalyticsTrafficAllowed({ production, hostname, token, verifiedToken, platformRole }) {
  if (!isAnalyticsEnvironment({ production, hostname })) return false;
  if (!token) return !verifiedToken;
  return token === verifiedToken && platformRole === "USER";
}
