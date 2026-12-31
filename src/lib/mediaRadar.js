import { API_BASE_URL } from "./apiConfig";

// One-shot, opt-in browser location. Round before a request leaves the device.
export async function getApproximateLocation() {
  if(!navigator.geolocation)throw new Error("Location is not available in this browser.");
  const position=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,
    ()=>reject(new Error("Location could not be accessed. You can continue without radar.")),
    {enableHighAccuracy:false,timeout:8000,maximumAge:60000}));
  return {lat:Math.round(position.coords.latitude*100)/100,lon:Math.round(position.coords.longitude*100)/100};
}
export async function loadNearbyOpportunities(token,location,signal) {
  const result=await fetch(`${API_BASE_URL}/api/prospects/media-photo-opportunities/search`,{
    method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},
    body:JSON.stringify({location}),signal,
  });
  if(!result.ok)throw new Error("Media Radar is temporarily unavailable.");
  return result.json();
}
export function secondsLeft(expiresAt,now) {
  return Math.max(0,Math.ceil((Date.parse(expiresAt)-now)/1000));
}
export function formatRadarTime(seconds) {
  return Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
}
