import { Link } from "react-router-dom";
import "../components/EditorialWorkspace.css";
import "../styles/EditorialPages.css";

export default function ContactPage() {
  return (
    <main className="app-shell editorial-dashboard editorial-contact">
      <Link to="/" className="button-link">
        ← Back to Home
      </Link>

      <header className="editorial-document-header">
        <h1>Contact</h1>
        <p>The Prospector is developed and maintained by App Intelligence.ca.</p>
      </header>

      <div className="editorial-contact-grid">
        <section className="dashboard-card">
          <h2>General inquiries</h2>
          <p>
            Email:{" "}
            <a href="mailto:build@appintelligence.ca" className="contact-link">
              build@appintelligence.ca
            </a>
          </p>
        </section>

        <section className="dashboard-card">
          <h2>Platform information</h2>
          <p>From local rinks to the world stage.</p>
          <p>Player research, career preservation and scouting tools for the hockey community.</p>
          <p>
            Website:{" "}
            <a
              href="https://appintelligence.ca"
              target="_blank"
              rel="noopener noreferrer"
              className="contact-link"
            >
              App Intelligence.ca
            </a>
          </p>
        </section>
      </div>
    </main>
  );
}
