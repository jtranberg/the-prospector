import { useEffect } from "react";

import { subscriptionOptions } from "./subscriptionOptions";

const pricingUrl = "https://unitedsportsprospects.com/pricing";

const offers = subscriptionOptions.map(({ plan, label, monthlyPriceCad }) => ({
  "@type": "Offer",
  name: `${label} subscription`,
  url: `${pricingUrl}#plan-${plan}`,
  price: monthlyPriceCad,
  priceCurrency: "CAD",
  description: "Monthly price after the 14-day free trial.",
  priceSpecification: {
    "@type": "UnitPriceSpecification",
    price: monthlyPriceCad,
    priceCurrency: "CAD",
    unitCode: "MON",
    unitText: "month",
  },
}));

export function useSubscriptionOffers() {
  useEffect(() => {
    const scripts = document.head.querySelectorAll(
      'script[type="application/ld+json"]',
    );

    for (const script of scripts) {
      const original = script.textContent;
      let data;

      try {
        data = JSON.parse(original);
      } catch {
        continue;
      }

      if (data?.["@type"] === "WebApplication") {
        script.textContent = JSON.stringify({ ...data, offers });

        return () => {
          script.textContent = original;
        };
      }
    }
  }, []);
}
