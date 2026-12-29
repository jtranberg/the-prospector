import { subscriptionOptions } from "./subscriptionOptions.js";

export const ORACLE_NAME = "The Oracle of Prospects";
export const ASSISTANT_MAX_MESSAGE = 280;
export const ASSISTANT_HISTORY_LIMIT = 24;

const roleDescriptions = {
  player: "Build your player profile, preserve career milestones and create a shareable player portfolio.",
  family: "Follow a player's progress, preserve milestones and share their hockey journey.",
  fan: "Research players, follow their progress and enjoy shareable hockey cards.",
  media: "Research players, find story context and prepare hockey coverage.",
  scout: "Search prospects, review statistics, compare players and build scouting watch lists.",
};

function link(label, to) { return { label, to }; }
const pricingLink = link("View plans and pricing", "/pricing");
const contactLink = link("Contact support", "/contact");

function answer(topic, text, links = [], suggestions = [], role = null) {
  const uniqueLinks = [...new Map(links.map((item) => [item.to, item])).values()];
  return { topic, text, links: uniqueLinks, suggestions, role };
}

export function assistantAccess(user, authenticated) {
  const signedIn = Boolean(authenticated && user);
  const member = signedIn && Boolean(user.platformRole === "ADMIN" ||
    user.lifetimeAccess || ["active", "trialing"].includes(user.subscriptionStatus));
  const role = signedIn ? String(user.workspaceType || user.plan || "").toLowerCase() : null;
  return { signedIn, member, role: Object.hasOwn(roleDescriptions, role) ? role : null };
}

function memberLink(access, label, to) {
  if (access.member) return link(label, to);
  return access.signedIn ? link("Open billing to activate access", "/billing") : link("Get started", "/register");
}

function billingLink(access) {
  return access.signedIn ? link("Open Billing", "/billing") : link("Sign in to Billing", "/login");
}

export function assistantGreeting(access = {}) {
  const name = access.role && subscriptionOptions.find((option) => option.plan === access.role)?.label;
  const text = access.signedIn
    ? `Welcome to your Prospector${name ? " " + name : ""} account. I’m ${ORACLE_NAME}, your guide to hockey intelligence. Ask me about statistical leaders, scoring or your membership.`
    : `Welcome to The Prospector. I’m ${ORACLE_NAME}, your guide to hockey intelligence. Ask me about memberships, the free trial or getting started.`;
  return answer("welcome", text, [], access.member
    ? ["Top goalies", "Most goals", "Most penalty minutes", "How does the Prospector Score work?"]
    : ["Which membership should I choose?", "How much does it cost?", "How does the free trial work?"]);
}

function rolesIn(text) {
  const patterns = {
    player: /\b(player|athlete|my career)\b/,
    family: /\b(family|families|parent|guardian)\b/,
    fan: /\b(fan|fans|supporter)\b/,
    media: /\b(media|journalist|reporter|writer|podcast)\b/,
    scout: /\b(scout|scouts|scouting|coach|recruiter)\b/,
  };
  return Object.keys(patterns).filter((role) => patterns[role].test(text));
}

function plansAnswer(access, roles = []) {
  const plans = subscriptionOptions.filter(({ plan }) => !roles.length || roles.includes(plan));
  const text = plans.map(({ plan, label, price }) => `${label} — ${price}. ${roleDescriptions[plan]}`).join("\n\n");
  return answer("plans", text + "\n\nNew subscriptions offer a 14-day trial; cancel before it ends to avoid the first charge.",
    [pricingLink, access.signedIn ? billingLink(access) : link("Register", "/register")],
    ["How does the free trial work?", "How do I cancel?"], roles.length === 1 ? roles[0] : null);
}

// Fixed product guidance, not a generative model. The user's message never
// becomes a URL, database query, instruction, or external request.
export function getAssistantReply(message, access = {}, previous = null) {
  if (typeof message !== "string" || !message.trim() || message.length > ASSISTANT_MAX_MESSAGE) {
    return answer("invalid", "Please enter a short question (up to 280 characters).");
  }
  const text = message.normalize("NFKC").toLowerCase().replace(/[’']/g, "").replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim();
  const roles = rolesIn(text);
  const explicitPlan = /\b(plan|plans|membership|memberships|subscribe|subscription)\b/.test(text);
  const pricing = /\b(price|prices|pricing|cost|costs|how much|monthly|fees|charge|charged)\b/.test(text);

  if (/\b(banned|suspended|locked|blocked|restricted|account lock)\b/.test(text)) {
    return answer("locked", "If your account access is locked, contact Prospector support for a review. A membership payment and permission to sign in are separate; I cannot unlock an account.", [contactLink]);
  }
  if (/\b(delete (my )?(data|account)|remove (my )?account|erase (my )?data)\b/.test(text)) {
    return answer("privacy-request", "You can review privacy and data deletion options. Account removal may have consequences for your saved work. Contact support if you need help with billing or a data request.",
      [link("Privacy policy", "/privacy"), access.signedIn ? link("Account data settings", "/delete-my-data") : contactLink]);
  }
  if (/\b(forgot|reset)\b.*\bpassword\b|\bpassword\b.*\b(forgot|reset)\b/.test(text)) {
    return answer("password", "Open Forgot Password and follow the reset instructions for your own account. Never share your password or reset link here.", [link("Forgot password", "/forgot-password"), contactLink]);
  }
  if (/\b(cancel|cancellation|unsubscribe|stop billing|stop my subscription)\b/.test(text)) {
    return answer("cancel", "Sign in and open Billing to cancel your subscription. Cancel before the trial ends to avoid the first charge. For a paid subscription, access continues until the end of the current billing period.", [billingLink(access), link("Refund policy", "/refund-policy")], ["How does the free trial work?"]);
  }
  if (/\b(refund|refunds|charged twice|duplicate charge)\b/.test(text)) {
    return answer("refund", "Review the Refund Policy and contact support for questions about a specific charge. I cannot see your payments or issue refunds.", [link("Refund policy", "/refund-policy"), contactLink]);
  }
  if (/\b(trial|free trial|14 days|14-day)\b/.test(text)) {
    return answer("trial", "The Prospector offers a 14-day trial for new subscriptions. Your selected plan renews monthly at its published CAD price. Stripe processes the first payment when the trial ends unless you cancel before then.", [pricingLink, access.signedIn ? billingLink(access) : link("Start a trial", "/register")], ["How much does it cost?", "How do I cancel?"]);
  }
  if (/\b(upgrade|resume|change plan|change membership|switch plan)\b/.test(text)) {
    return answer("billing-change", "Sign in and open Billing to review the available subscription changes. The billing screen confirms applicable membership changes; I cannot modify your subscription.", [billingLink(access), pricingLink]);
  }
  if (/\b(team)\b/.test(text) && explicitPlan) {
    return answer("team", "The current public pricing page lists Player, Family, Fan, Media and Scout memberships. Contact support about team membership availability or organizational workflows.", [pricingLink, contactLink]);
  }
  if (pricing || explicitPlan || /\b(which role|what role|what should i choose)\b/.test(text)) {
    const selected = roles.length ? roles : pricing && previous?.role ? [previous.role] : [];
    return plansAnswer(access, selected);
  }
  if (/\b(score|scoring|rank|ranking|tier|diamond|platinum|gold|hidden gem|hidden gems|goalie model|goaltender model)\b/.test(text)) {
    return answer("score", "The Prospector Score is a 0–100 screening indicator, not a prediction of draft success. Skater scoring considers available production, sample confidence, age, upside, position and penalty risk. Goaltenders use a separate beta model based on save performance and sample confidence. The models are not calibrated against each other. Missing or unsuitable statistics may be unscored. Review the underlying player record and use human judgment.", [memberLink(access, "Open prospect database", "/prospects"), link("Responsible AI", "/responsible-ai")], ["Find a player", "What is the player network?"]);
  }
  if (/\b(network|followers|following|follow a player|follow players)\b/.test(text)) {
    return answer("network", "The Prospector Network lets eligible signed-in members follow eligible official adult athlete profiles. Network reach represents unique follow activity on this platform, not an athlete's social-media audience, a verified professional endorsement, or a scouting rating. Youth and restricted profiles are excluded.", [memberLink(access, "Open player research", "/dashboard")], ["Find a player", "How does the Prospector Score work?"]);
  }
  if (/\b(invite|invitation|invite a player|invite players)\b/.test(text)) {
    return answer("invite", "Use the invitation workflow to invite players or other eligible members. The available options depend on your role and membership. Youth invitations include guardian safeguards.", [memberLink(access, "Open invitation workflow", "/invite")], ["Which membership should I choose?"]);
  }
  if (/\b(claim|milestone|milestones|timeline|portfolio|my profile|player card|digital card|my career)\b/.test(text)) {
    return answer("profile", "Player profiles and career timelines help preserve statistics, achievements and milestones. Use your dashboard for available profile and card tools. Claims are reviewed before approved changes to the associated athlete record.", [memberLink(access, "Open your dashboard", "/dashboard"), link("Data sources", "/data-sources")], ["Find a player", "Show Player membership"]);
  }
  if (/\b(find|search|lookup|look up|compare|watchlist|watch list|research|database|stats|statistics|player ranking)\b/.test(text)) {
    return answer("research", "Open the prospect database, search by a player's name or use available filters, and open the player record. The dashboard provides research and scouting workflows. This support guide cannot run a live player search, compare individual records, or invent statistics.", [memberLink(access, "Open prospect database", "/prospects"), memberLink(access, "Open dashboard", "/dashboard")], ["How does the Prospector Score work?", "What is the player network?"]);
  }
  if (/\b(bill|billing|payment|payments|stripe|credit card|invoice)\b/.test(text)) {
    return answer("billing", "Stripe handles subscription payments. Sign in and open Billing to review the subscription options available on your account. Never enter card or payment details in this chat.", [billingLink(access), contactLink], ["How do I cancel?", "How much does it cost?"]);
  }
  if (/\b(register|registration|sign up|signup|sign in|login|log in|create account|start account)\b/.test(text)) {
    return answer("signup", "Choose your account type when registering, complete signup verification and follow the membership checkout flow. If you already have an account, sign in instead.", [link("Register", "/register"), link("Sign in", "/login")], ["Which membership should I choose?", "How does the free trial work?"]);
  }
  if (/\b(privacy|private|secure|security|data source|data sources|consent)\b/.test(text)) {
    return answer("trust", "The Trust Center explains data sources, security, privacy and responsible use. This guided assistant uses fixed product answers and does not request private player information.", [link("Trust Center", "/trust"), link("Privacy policy", "/privacy"), link("Data sources", "/data-sources")]);
  }
  if (/\b(soccer|football|basketball|baseball|rugby|volleyball|cricket|motocross|golf|sports|lacrosse)\b/.test(text)) {
    return answer("sports", "The Prospector currently focuses on hockey intelligence. Use the public site for current product availability; other sports are not promised by this assistant.", [link("Learn about The Prospector", "/about"), pricingLink]);
  }
  if (/\b(are you ai|what can you do|how do you work|what is this assistant|are you a bot|are you a chatbot|artificial intelligence)\b/.test(text)) {
    return answer("capabilities", "I am a guided product assistant with prewritten answers, not a generative AI model. I can help you navigate memberships, billing, player research and scoring. I cannot access private accounts. Eligible members can ask supported statistical leaderboard questions.", [contactLink], assistantGreeting(access).suggestions);
  }
  if (/\b(what is the prospector|what is prospector|what is united sports prospects|what does the prospector do|about the prospector)\b/.test(text)) {
    return answer("about", "The Prospector is a hockey intelligence platform for players, families, fans, media and scouts. It brings together prospect research, player profiles, scouting tools and digital hockey cards.", [link("Learn about The Prospector", "/about"), pricingLink], ["Which membership should I choose?", "Find a player"]);
  }
  if (/\b(contact|support|human|help desk|speak to)\b/.test(text)) {
    return answer("support", "For account-specific questions, corrections or anything I cannot answer, use the Contact page to reach the Prospector team.", [contactLink]);
  }
  if (roles.length && /\b(i am|im|i m|i want to be|as a|show|for)\b/.test(text)) return plansAnswer(access, roles);
  if (/^(hi|hello|hey|good morning|good afternoon|good evening|help|start)$/.test(text)) return assistantGreeting(access);
  if (/^(thanks|thank you|great|awesome|perfect|thankyou)$/.test(text)) return answer("thanks", "You're welcome. What else would you like to know?", [], assistantGreeting(access).suggestions);
  return answer("unknown", "Please keep questions related to hockey, athlete statistics or The Prospector. I can help with memberships, trials, billing, player research, scoring and Network. For a specific question, contact the Prospector team.", [contactLink], assistantGreeting(access).suggestions);
}
