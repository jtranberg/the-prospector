export default function TopNav() {
  return (
    <nav className="football-top-nav">
      <a
        href="https://unitedsportsprospects.com/"
        className="football-nav-brand"
      >
        United Sports Prospects
      </a>

      <div className="football-nav-links">
        <a href="https://the-prospector.netlify.app/">
          Hockey Prospector
        </a>

        <a
          href="https://unitedsportsprospects.com/"
          aria-current="page"
        >
          Football Prospects
        </a>
      </div>

      <a
        href="https://the-prospector.netlify.app/"
        className="football-account-link"
      >
        My Account
      </a>
    </nav>
  );
}