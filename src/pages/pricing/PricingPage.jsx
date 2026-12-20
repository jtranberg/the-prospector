import ReadingPath from "../../components/common/ReadingPath";
import { publicSeoPages } from "../../lib/publicSeo.mjs";
import { Link } from "react-router-dom";

import ProductTestimonials from "../../components/common/ProductTestimonials";
import { useAuth } from "../../hooks/useAuth";
import { subscriptionOptions } from "../../lib/subscriptionOptions";
import { useSubscriptionOffers } from "../../lib/useSubscriptionOffers";
import "./PricingPage.css";

const groups = [
  {
    name: "Players, families and fans",
    description: "Follow a player's progress and create or share player cards.",
    roles: ["player", "family", "fan"],
  },
  {
    name: "Media",
    description: "Research players and find context for stories and coverage.",
    roles: ["media"],
  },
  {
    name: "Scouting",
    description: "Search hockey prospects, compare players, and build watch lists.",
    roles: ["scout"],
  },
];

const questions = [
  {
    question: "Which plans can I choose?",
    answer: `Choose from ${subscriptionOptions.map(({ label }) => label).join(", ")}. You choose your role when you sign up.`,
  },
  {
    question: "What happens after the 14-day free trial?",
    answer:
      "Your selected plan renews monthly at the price shown above. Stripe processes your first payment when the trial ends unless you cancel before then.",
  },
  {
    question: "How do I cancel?",
    answer:
      "Sign in and open Billing to cancel. If you cancel before your trial ends, you won’t be charged. If you cancel a paid plan, you keep access until the end of your current billing period.",
  },
];

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: questions.map(({ question, answer }) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: { "@type": "Answer", text: answer },
  })),
};

export default function PricingPage() {
  useSubscriptionOffers();
  const { isAuthenticated } = useAuth();

  return (
    <main className="usp-pricing">
      <header className="usp-pricing-header">
        <Link to="/">United Sports Prospects home</Link>
        <h1>The Prospector pricing</h1>
        <p>{publicSeoPages["/pricing"].definition} Cancel before the trial ends to avoid the first charge.</p>
        <ReadingPath path="/pricing" />
      </header>

      <div className="usp-pricing-grid">
        {groups.map(({ name, description, roles }) => (
          <section className="usp-pricing-card" key={name}>
            <h2>{name}</h2>
            <p>{description}</p>
            <dl>
              {subscriptionOptions
                .filter(({ plan }) => roles.includes(plan))
                .map(({ plan, label, price }) => (
                  <div
                    className="usp-pricing-price"
                    id={`plan-${plan}`}
                    key={plan}
                  >
                    <dt>{label}</dt>
                    <dd>{price}</dd>
                  </div>
                ))}
            </dl>
          </section>
        ))}
      </div>

      <div className="usp-pricing-actions">
        <Link
          className="usp-pricing-button"
          to={isAuthenticated ? "/billing" : "/register"}
        >
          {isAuthenticated
            ? "Manage your subscription"
            : "Start your 14-day free trial"}
        </Link>
        <p className="usp-pricing-cancellation">
          Cancel in Billing at any time. If you’ve paid, you keep access until
          that billing period ends. <Link to="/refund-policy">Refund policy</Link>
        </p>
      </div>
      <section className="usp-pricing-faq" aria-labelledby="pricing-faq">
        <h2 id="pricing-faq">Pricing questions</h2>
        {questions.map(({ question, answer }) => (
          <div key={question}>
            <h3>{question}</h3>
            <p>{answer}</p>
          </div>
        ))}
      </section>
      <ProductTestimonials />
      <script type="application/ld+json">{JSON.stringify(faqSchema)}</script>
    </main>
  );
}
