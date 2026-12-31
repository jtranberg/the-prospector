import test from "node:test";
import assert from "node:assert/strict";
import {makeMediaOpportunity,activeMediaOpportunities,listMediaOpportunities,approximateLocation,mayReceiveMediaAlerts,nearbyBoundingFilter} from "../src/api/lib/mediaOpportunityPolicy.js";
const now=new Date("2026-12-31T18:00:00Z");
const arena={lat:48.45,lon:-123.37};
const player={eliteId:"101",name:"Fixture",team:"Fixture team",dateOfBirth:"1998-01-01"};
const lock={token:"private",userId:"private-user",kind:"game",expiresAt:new Date(+now+900000)};
function reserved(p=player,venue=arena){const opportunity=makeMediaOpportunity(p,lock,now,venue);return {...p,preservationLock:{...lock,opportunityId:opportunity?.id},mediaPhotoOpportunities:opportunity?[opportunity]:[]};}
test("geo is rounded and invalid coordinates cannot be used",()=>{
  assert.deepEqual(approximateLocation({lat:48.452317,lon:-123.37423}),arena);
  assert.equal(approximateLocation({lat:100,lon:3}),null);
  assert.equal(approximateLocation({lat:"48.45",lon:3}),null);
});
test("rinkside, nearby and out-of-zone alerts; no coordinate or lock disclosure",()=>{
  const record=reserved();
  const rinkside=listMediaOpportunities([record],arena,now);
  assert.equal(rinkside[0].zone,"rinkside");
  assert.equal(listMediaOpportunities([record],{lat:48.49,lon:-123.37},now)[0].zone,"nearby");
  assert.equal(listMediaOpportunities([record],{lat:48.60,lon:-123.37},now).length,0);
  assert.equal(listMediaOpportunities([record],null,now).length,0);
  assert.equal("venue" in rinkside[0],false);
  assert.equal("token" in rinkside[0],false);
  assert.equal("userId" in rinkside[0],false);
  assert.ok(nearbyBoundingFilter(arena)["venue.lat"]);
});
test("no venue, young or opted-out player, expired or closed lock never broadcasts",()=>{
  assert.equal(listMediaOpportunities([reserved(player,null)],arena,now).length,0);
  assert.equal(makeMediaOpportunity({...player,dateOfBirth:"2012-01-01"},lock,now,arena),null);
  assert.equal(makeMediaOpportunity({...player,networkOptOut:true},lock,now,arena),null);
  assert.equal(makeMediaOpportunity({...player,profileOrigin:"player_submitted"},lock,now,arena),null);
  assert.equal(activeMediaOpportunities(reserved(),new Date(+now+900000)).length,0);
  const closed=reserved();delete closed.preservationLock;
  assert.equal(listMediaOpportunities([closed],arena,now).length,0);
});
test("only certified active media accounts may use radar",()=>{
  const user={workspaceType:"MEDIA",mediaCertified:true,membershipActive:true};
  assert.equal(mayReceiveMediaAlerts(user),true);
  assert.equal(mayReceiveMediaAlerts({...user,mediaCertified:false}),false);
  assert.equal(mayReceiveMediaAlerts({...user,workspaceType:"FAN"}),false);
});
