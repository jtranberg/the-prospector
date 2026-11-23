export const subscriptionOptions = [
  {
    plan: "player",
    label: "Player",
    monthlyPriceCad: 5,
  },
  {
    plan: "family",
    label: "Family",
    monthlyPriceCad: 10,
  },
  {
    plan: "fan",
    label: "Fan",
    monthlyPriceCad: 10,
  },
  {
    plan: "media",
    label: "Media",
    monthlyPriceCad: 25,
  },
  {
    plan: "scout",
    label: "Scout",
    monthlyPriceCad: 39.95,
  },
].map((option) => ({
  ...option,
  price: `$${option.monthlyPriceCad.toFixed(2)} CAD / month`,
}));
