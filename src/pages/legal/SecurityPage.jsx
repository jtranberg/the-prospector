import LegalLayout from "../../components/trust/LegalLayout";

export default function SecurityPage() {
  return (
    <LegalLayout
      eyebrow="Security"
      title="Protecting scouting intelligence."
      intro="The Prospector is built with practical security measures designed to protect user accounts, scouting notes, prospect data, and platform workflows."
    >
      <section aria-labelledby="security-in-place">
        <h2 id="security-in-place">In place today</h2>
        <h3>Accounts and workspaces</h3>
        <p>
          Sign in to access your scouting workspace. Your account role determines which workspace you see.
        </p>
        <h3>Connections and data storage</h3>
        <p>
          The site and API use HTTPS, and player and account data are stored in a managed database.
        </p>
      </section>

      <h2>API Protection</h2>
      <p>
        API endpoints should use validation, access controls, rate limits, and
        error handling to reduce abuse and protect platform reliability.
      </p>


      <h2>Monitoring</h2>
      <p>
        Platform health, API usage, errors, and unusual activity should be
        reviewed to support reliability and responsible operation.
      </p>

      <h2>Backups and Recovery</h2>
      <p>
        Backups and recovery planning help protect against accidental data loss,
        infrastructure issues, and unexpected outages.
      </p>

      <section aria-labelledby="security-roadmap">
        <h2 id="security-roadmap">On the roadmap</h2>
        <p>
          We plan to add more detailed permissions for teams with multiple scouts and expand audit logging. The roadmap also includes data export controls, admin review tools, and security checklists.
        </p>
      </section>
    </LegalLayout>
  );
}