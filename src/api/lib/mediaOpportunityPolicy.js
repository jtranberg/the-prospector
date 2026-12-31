import { randomUUID } from "node:crypto";
import { isKnownAdult, isSubmitted } from "./playerConsent.js";

export const NEARBY_KM=8; // Approximate proximity, NOT a routed 15-minute ETA.
export const RINKSIDE_KM=1.5; // Coarse 1 km location precision, not proof of attendance.
export function mayReceiveMediaAlerts(user) {
  return Boolean(user?.membershipActive && user.workspaceType === "MEDIA" && user.mediaCertified);
}
export function isMediaOpportunityEligible(player, now = new Date()) {
  return Boolean(player && /^\d{1,20}$/.test(String(player.eliteId)) &&
    !isSubmitted(player) && !player.profileVisibility && player.networkOptOut !== true &&
    isKnownAdult(player, now));
}
export function approximateLocation(value) {
  if (!value || typeof value.lat !== "number" || typeof value.lon !== "number" ||
      !Number.isFinite(value.lat) || !Number.isFinite(value.lon) ||
      Math.abs(value.lat)>90 || Math.abs(value.lon)>180) return null;
  return {lat:Math.round(value.lat*100)/100,lon:Math.round(value.lon*100)/100};
}
export function makeMediaOpportunity(player, lock, now = new Date(), venue=null) {
  if (lock.kind !== "game" || !isMediaOpportunityEligible(player, now)) return null;
  const location=approximateLocation(venue);
  return { id: randomUUID(), startsAt: now, expiresAt: lock.expiresAt, ...(location?{venue:location}:{}) };
}
export function activeMediaOpportunities(player, now = new Date()) {
  if (!isMediaOpportunityEligible(player, now)) return [];
  const lock=player.preservationLock;
  if(lock?.kind!=="game" || +new Date(lock.expiresAt)<=+now)return [];
  return (player.mediaPhotoOpportunities || [])
    .filter(item => item.id===lock.opportunityId && +new Date(item.startsAt) <= +now && +new Date(item.expiresAt) > +now);
}
export const publicOpportunity=({id,startsAt,expiresAt})=>({id,startsAt,expiresAt});
export function currentMediaOpportunity(player, id, now = new Date()) {
  if (typeof id !== "string" || !id) return null;
  return activeMediaOpportunities(player, now).find(item => item.id === id) || null;
}
export function getDistanceKm(a,b) {
  const rad=x=>x*Math.PI/180;
  const dlat=rad(b.lat-a.lat),dlon=rad(b.lon-a.lon);
  const h=Math.sin(dlat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dlon/2)**2;
  return 6371*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,h))));
}
export function nearbyBoundingFilter(location) {
  const latPad=NEARBY_KM/110+.02;
  const lonPad=Math.min(180,NEARBY_KM/(110*Math.max(.0001,Math.cos(location.lat*Math.PI/180)))+.02);
  const min=location.lon-lonPad,max=location.lon+lonPad;
  const lon=min<-180||max>180 ? {} : {"venue.lon":{$gte:min,$lte:max}};
  return {"venue.lat":{$gte:Math.max(-90,location.lat-latPad),$lte:Math.min(90,location.lat+latPad)},...lon};
}
export function listMediaOpportunities(players, location, now = new Date()) {
  if(!approximateLocation(location))return [];
  const result=[];
  for(const player of players)for(const item of activeMediaOpportunities(player,now)){
    const venue=approximateLocation(item.venue);
    if(!venue)continue; // A game without an at-rink location is never broadcast.
    const distance=getDistanceKm(location,venue);
    if(distance>NEARBY_KM)continue;
    result.push({...publicOpportunity(item),playerId:String(player.eliteId),playerName:player.name||"Player",team:player.team||"",
      zone:distance<=RINKSIDE_KM?"rinkside":"nearby"});
  }
  return result.sort((a,b)=>Number(b.zone==="rinkside")-Number(a.zone==="rinkside")||+new Date(a.expiresAt)-+new Date(b.expiresAt));
}
