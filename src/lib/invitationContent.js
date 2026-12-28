export const PROSPECTOR_INTRO = "The Prospector is a global hockey player discovery and athlete archive. Find players, explore career statistics and stories, follow your favourites, and discover digital hockey cards that celebrate a player’s journey.";
export const PROSPECTOR_GENESIS = "Can’t find your player? Invite them to start their journey. Verified players may recognize the original contributor on their Genesis Card, with consent.";
export const PROSPECTOR_SCALE = Object.freeze({ players: "260,000+ player profiles", countries: "110 countries" });

// A recipient's suggested role changes the presentation, not access or permissions.
const GENERIC = Object.freeze({
  label: "The Prospector",
  image: "hero",
  imageAlt: "Hockey player and family at the rink",
  headline: "You’re invited.",
  tagline: "More than a jersey number.",
  benefitTitle: "Find your player. Be part of their Genesis.",
  description: "Discover hockey player profiles, follow your favourites and help a player begin their Genesis story. Verified players may recognize contributors with consent.",
  cta: "Explore your invitation",
});
const CONTENT = Object.freeze({
  PLAYER: {
    label: "Adult player", image: "player", imageAlt: "Hockey player on the ice",
    headline: "Your game. Your story.", tagline: "Every hockey journey has a beginning.",
    benefitTitle: "Build your hockey identity.",
    description: "Request your own verified player profile, celebrate your milestones and begin your Genesis story. Players under 19 must use a legal parent or guardian’s Family account.",
    cta: "Explore your player invitation",
  },
  YOUTH_PLAYER: {
    label: "Family Hub — parent / legal guardian", image: "family", imageAlt: "Hockey family at the rink",
    headline: "Big dreams start on the ice.", tagline: "Celebrate every step of their hockey journey.",
    benefitTitle: "Give your young athlete a place to begin.",
    description: "This invitation is for the parent or legal guardian of a player under 19. Create your own Family Hub, request your athlete’s verified profile and celebrate their milestones and Genesis Card. Their profile starts private, and any sharing requires your consent and verification.",
    cta: "Explore your youth player invitation",
  },
  FAMILY: {
    label: "Parent / guardian (Family Hub)", image: "family", imageAlt: "Hockey family at the rink",
    headline: "Their game. Your memories.", tagline: "Be there for every milestone.",
    benefitTitle: "Follow your athlete’s journey.",
    description: "Create a Family Hub, follow the players you care about and help your athlete begin their verified Genesis story. A legal parent or guardian manages a minor’s profile.",
    cta: "Explore your Family Hub invitation",
  },
  SCOUT: {
    label: "Coach / Scout", image: "scout", imageAlt: "Hockey scout watching the game",
    headline: "Discover the next prospect.", tagline: "See beyond the stat line.",
    benefitTitle: "Research talent with confidence.",
    description: "Explore hockey player profiles, compare prospects and build your watch lists as you follow emerging talent across leagues.",
    cta: "Explore your Coach / Scout invitation",
  },
  FAN: {
    label: "Fan", image: "fans", imageAlt: "Hockey fans watching the game",
    headline: "Your player. Your play.", tagline: "Get closer to the game.",
    benefitTitle: "Follow the players you love.",
    description: "Discover player profiles and statistics, follow your favourites and explore hockey stories from leagues around the world.",
    cta: "Explore your Fan Hub invitation",
  },
  MEDIA: {
    label: "Media", image: "media", imageAlt: "Hockey media covering the game",
    headline: "Every player has a story.", tagline: "Find the story behind the jersey.",
    benefitTitle: "Discover the people behind the game.",
    description: "Research players, explore the stories behind emerging talent and use player profiles and statistics as a starting point for your hockey coverage.",
    cta: "Explore your Media invitation",
  },
});
export function invitationContent(role) {
  return typeof role === "string" && Object.hasOwn(CONTENT, role) ? CONTENT[role] : GENERIC;
}
