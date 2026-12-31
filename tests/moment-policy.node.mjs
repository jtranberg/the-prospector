import test from "node:test";
import assert from "node:assert/strict";
import {remaining,readGame,readPhoto,readEqualization,canPhoto,canMediaPhoto,canEqualize,lease,held,currentTotals,scope,quota,available} from "../src/api/lib/momentPolicy.js";
const now=new Date("2026-12-31T18:00:00Z");
const adult={eliteId:"123",dateOfBirth:"2000-01-01",season:"2026-2027",team:"A",league:"B"};
const member={id:"abc",workspaceType:"FAN",membershipActive:true};
test("four total updates including official and game, with legacy fallback",()=>{
  const history=[0,1,2,3].map((n)=>({enrichedAt:new Date(+now-n*60000),kind:n%2?"game":"official"}));
  assert.equal(remaining({enrichmentHistory:history,enrichedAt:history[0].enrichedAt},now),0);
  assert.equal(remaining({enrichedAt:now,enrichmentHistory:history.slice(1,3)},now),1);
  assert.equal(remaining({enrichmentHistory:[{enrichedAt:new Date(+now-8*86400000)}]},now),4);
  assert.equal(quota(now).$expr.$lt[1],4);
  assert.equal(available(now).$or[1]["preservationLock.expiresAt"].$lte,now);
});
test("lease is exclusive for fifteen minutes",()=>{
  const lock=lease(member,"game",now);
  assert.equal(+lock.expiresAt-+now,900000);
  assert.equal(held(lock,now)["preservationLock.userId"],member.id);
  assert.equal(held(lock,now)["preservationLock.token"],lock.token);
});
test("single game key, valid stats and no guessing already-counted games",()=>{
  const body={date:"2026-12-30",opponent:"Team A!",goals:2,assists:1,pim:4,notInOfficialTotals:true};
  assert.equal(readGame(body,now).gameKey,readGame({...body,opponent:"team a"},now).gameKey);
  assert.throws(()=>readGame({...body,goals:1.5},now));
  assert.throws(()=>readGame({...body,notInOfficialTotals:false},now));
  assert.throws(()=>readGame({...body,date:"2027-01-01"},now));
});
test("media unlimited photo mode requires certification and verified adult status",()=>{
  const media={...member,workspaceType:"MEDIA",mediaCertified:true};
  assert.equal(canMediaPhoto(adult,media),true);
  assert.equal(canMediaPhoto(adult,member),false);
  assert.equal(canPhoto(adult,{...media,mediaCertified:false}),false);
  assert.equal(canPhoto({...adult,dateOfBirth:"2010-01-01"},media),false);
  assert.throws(()=>readPhoto({photo:"aaaa",photoConsent:true}));
  assert.throws(()=>readPhoto({photo:"/9j/2Q=="}));
});
test("only verified player/guardian owner can finalize and scope survives official refresh",()=>{
  const player={...adult,profileOwnerUserId:member.id,profileAuthorityVerifiedAt:now};
  assert.equal(canEqualize(player,member),false);
  assert.equal(canEqualize(player,{...member,workspaceType:"PLAYER"}),true);
  assert.equal(canEqualize(player,{...member,id:"other",workspaceType:"PLAYER"}),false);
  const totals={scope:scope(player,now),games:12,goals:5,assists:4,pim:8};
  assert.equal(currentTotals({...player,preservationTotals:totals,games:20},now),totals);
  assert.equal(currentTotals({...player,preservationTotals:totals,season:"2027-2028"},now),null);
  assert.deepEqual(readEqualization({...totals,confirm:true}),{games:12,goals:5,assists:4,pim:8});
});
