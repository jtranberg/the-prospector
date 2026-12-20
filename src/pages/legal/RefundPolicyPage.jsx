import ReadingPath from "../../components/common/ReadingPath";
import { publicSeoPages } from "../../lib/publicSeo.mjs";
export default function RefundPolicyPage() {
  return (
    <main className="legal-page">
      <div className="legal-container">

        <h1>Refund Policy</h1>
        <p>{publicSeoPages["/refund-policy"].definition}</p>

        <ReadingPath path="/refund-policy" />
        <p className="legal-updated">
          Last Updated: July 13, 2026
        </p>

        <p>
          Cancel before your 14-day free trial ends to avoid the first charge.
        </p>
        <p>
          If you cancel a paid subscription, it won’t renew. You keep access until the end of the billing period you’ve already paid for.
        </p>

        <section>
          <h2>Refunds for a paid billing period</h2>

          <p>
            All subscription purchases are final. United Sports Prospects does
            not provide refunds or partial refunds for subscription fees after
            a billing period has begun.
          </p>

          <p>
            By purchasing a subscription, you acknowledge and agree that you
            are purchasing immediate access to digital services and that
            subscription payments are non-refundable except where required by
            applicable law.
          </p>
        </section>

        <section>
          <h2>Subscription Cancellation</h2>

          <p>
            You may cancel your subscription at any time through your account
            settings.
          </p>

          <p>
            When you cancel your subscription, no future billing will occur.
            Your subscription will remain active until the end of your current
            paid billing period, after which it will expire automatically.
          </p>

          <p>
            Cancelling your subscription does not entitle you to a refund for
            the remaining portion of your current billing period.
          </p>
        </section>

        <section>
          <h2>Billing Errors</h2>

          <p>
            If you believe you have been charged in error, charged more than
            once for the same subscription, or experienced another billing
            issue, please contact us promptly so we can investigate and correct
            the problem if necessary.
          </p>
        </section>

        <section>
          <h2>Policy Changes</h2>

          <p>
            United Sports Prospects may update this Refund Policy from time to
            time. Any changes become effective immediately upon publication on
            this page.
          </p>
        </section>

      </div>
    </main>
  );
}