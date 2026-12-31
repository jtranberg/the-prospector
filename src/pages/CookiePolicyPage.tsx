import LegalLayout from "../components/trust/LegalLayout";

export default function CookiePolicyPage() {
  return (
    <LegalLayout
      eyebrow="Privacy and preferences"
      title="Cookie Policy"
      intro="The Prospector uses cookies and local browser storage to improve performance, remember preferences, and enhance the scouting experience."
    >

      <h2>What We Store</h2>

      <ul>
        <li>User preferences and interface settings</li>
        <li>Session and navigation information</li>
        <li>Performance and analytics information</li>
      </ul>
      <h2>Optional Analytics</h2>

      <p>
        With your consent, we record signed-in feature activity
        such as searches, player-card views, and saved intelligence.
        This helps us understand trial use and improve the product.
      </p>

      <p>
        With analytics consent, Google Analytics also receives a broad
        membership category, such as visitor, Ambassador, trial or paid,
        to help us understand product usage. We do not send names, email
        addresses, payment details or account identifiers with this category.
        Signed-in platform administrators and local development traffic
        are excluded.
      </p>

      <p>
        Detailed activity is retained for up to 180 days and is
        available only to platform administrators. Account and
        billing records are maintained separately to operate
        your subscription.
      </p>

      <p>
        Choosing Essential Only stops optional activity recording
        and Google Analytics.
      </p>

      <button
        className="button-link"
        type="button"
        onClick={() => {
          window.dispatchEvent(
            new Event("prospector-open-cookie-settings"),
          );
        }}
      >
        Change Cookie Preferences
      </button>

      <h2>Third-Party Services</h2>

      <p>
        External services may use cookies according to their own privacy
        policies.
      </p>

      <h2>Contact</h2>

      <p>
        Questions regarding cookies may be directed to App Intelligence.
      </p>
    </LegalLayout>
  );
}