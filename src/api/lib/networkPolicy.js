import { isKnownAdult, isSubmitted } from "./playerConsent.js";

export function validNetworkAthleteId(id) {
  return typeof id === "string" && /^\d{1,20}$/.test(id);
}

export function isNetworkEligible(player, now = new Date()) {
  return Boolean(player && validNetworkAthleteId(player.eliteId) &&
    !isSubmitted(player) && !player.profileVisibility && player.networkOptOut !== true &&
    player.source === "elite_prospects" && isKnownAdult(player, now));
}
