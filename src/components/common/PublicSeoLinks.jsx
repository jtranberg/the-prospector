import { Link } from "react-router-dom";

import { linkLabels, parentPath, publicSeoPages } from "../../lib/publicSeo.mjs";
import "./PublicSeoLinks.css";

export default function PublicSeoLinks({ path }) {
  const page = publicSeoPages[path];

  // Both homepage layouts include their related links in their own footer.
  if (!page || path === "/") {
    return null;
  }

  const parent = parentPath(path);

  return (
    <footer className="public-seo-links">
      {path !== "/" && (
        <nav aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          {parent !== "/" && <> / <Link to={parent}>Trust Center</Link></>}
          {" / "}
          <span aria-current="page">{page.label}</span>
        </nav>
      )}
      <nav aria-label="Related pages">
        <h2>Related pages</h2>
        <ul>
          {page.related.map((url) => (
            <li key={url}><Link to={url} reloadDocument={url.startsWith("/blog/") || url.startsWith("/vs/")}>{linkLabels[url]}</Link></li>
          ))}
        </ul>
      </nav>
      <nav aria-label="About and contact">
        <Link to="/about">About The Prospector</Link>
        {" · "}
        <Link to="/contact">Contact App Intelligence.ca</Link>
      </nav>
    </footer>
  );
}
