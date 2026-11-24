(() => {
  const links = document.querySelectorAll("[data-blog-return]");
  if (!links.length) return;

  const key = "prospector.blog.returnTo";

  function sameOriginUrl(value) {
    if (!value) return null;
    try {
      const url = new URL(value);
      return url.origin === location.origin ? url : null;
    } catch {
      return null;
    }
  }

  function isBlog(url) {
    return url?.pathname === "/blog" || url?.pathname.startsWith("/blog/");
  }

  function isAppPage(url) {
    return url && !isBlog(url)
      && !/^\/(?:login|register|forgot-password|reset-password)(?:\/|$)/.test(url.pathname)
      && url.pathname !== "/";
  }

  const fromApp = new URLSearchParams(location.search).get("from") === "app";
  const previous = sameOriginUrl(document.referrer);
  const dashboard = new URL("/dashboard", location.origin);
  let destination = null;

  if (fromApp) destination = isAppPage(previous) ? previous : dashboard;

  try {
    if (fromApp) {
      sessionStorage.setItem(key, destination.href);
    } else if (isBlog(previous)) {
      const saved = sameOriginUrl(sessionStorage.getItem(key));
      if (isAppPage(saved)) destination = saved;
    } else {
      sessionStorage.removeItem(key);
    }
  } catch {
    // The marked app entry still works if session storage is unavailable.
  }

  if (destination) {
    for (const link of links) {
      link.href = destination.href;
      if (!link.classList.contains("brand")) link.textContent = "Back to the app";
    }
  }
})();
