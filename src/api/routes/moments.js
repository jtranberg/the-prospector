import express from "express";
import Prospect from "../models/Prospect.js";
import Photo from "../models/PreservedPhoto.js";
import { requireAuth, requireActiveMembership } from "../middleware/authMiddleware.js";
import { prospectVisibilityFilter, isKnownAdult } from "../lib/playerConsent.js";
import { available, quota, remaining, canContribute, canPhoto, canMediaPhoto, canEqualize, scope, stats, currentTotals, readGame, readEqualization, lease, held, readPhoto } from "../lib/momentPolicy.js";

import { makeMediaOpportunity, activeMediaOpportunities, currentMediaOpportunity, isMediaOpportunityEligible, publicOpportunity } from "../lib/mediaOpportunityPolicy.js";

const router = express.Router({ mergeParams: true });
router.use(requireAuth, requireActiveMembership);
router.use(async (req,res,next) => {
  res.set("Cache-Control","private, no-store");
  req.player = await Prospect.findOne({ eliteId: String(req.params.eliteId), ...prospectVisibilityFilter(req.user) }).lean();
  if (!req.player) return res.status(404).json({error:"Player not found."});
  next();
});
const playerFilter = req => ({ _id: req.player._id });
const contributor = req => ({
  contributorUserId: req.user.id,
  contributorName: req.body.credit === true ? req.user.name : "Community member",
});
const failure = (res, error, status=409) => res.status(status).json({error});
const safeGame = ({ date, opponent, goals, assists, pim, contributorName, createdAt, photoId, photoContributorName }) => ({ date, opponent, goals, assists, pim, contributorName, createdAt, photoId, photoContributorName });
const photoDTO = photo => ({id:String(photo._id),imageUrl:"data:image/jpeg;base64,"+photo.content,contributorName:photo.contributorName,createdAt:photo.createdAt,opportunityId:photo.opportunityId||null});
const activeGame = (player,now=new Date()) => player.preservationLock?.kind==="game" && +new Date(player.preservationLock.expiresAt)>+now ? player.preservationLock : null;
const ownsGame = (player,user,now=new Date()) => activeGame(player,now)?.userId===user.id;
async function candidatePhotos(player,user,now=new Date()) {
  const lock=activeGame(player,now);
  if(!lock || !ownsGame(player,user,now) || !canPhoto(player,user) || !lock.opportunityId)return [];
  const ids=(lock.candidates||[]).map(item=>item.photoId);
  if(!ids.length)return [];
  return (await Photo.find({_id:{$in:ids},playerId:player.eliteId,opportunityId:lock.opportunityId,committed:false}).sort({createdAt:1}).lean()).map(photoDTO);
}
async function state(player,user) {
  const now = new Date();
  const totals = currentTotals(player,now);
  const permitted = canContribute(player,user);
  const lock = player.preservationLock;
  const active = lock && +new Date(lock.expiresAt) > +now;
  const photo = permitted && isKnownAdult(player) && player.currentPreservedPhoto
    ? await Photo.findOne({_id:player.currentPreservedPhoto,playerId:player.eliteId}).lean() : null;
  return { playerId:player.eliteId, remaining:remaining(player,now), canContribute:permitted,
    canPhoto:canPhoto(player,user), canMediaPhoto:canMediaPhoto(player,user), canEqualize:canEqualize(player,user),
    lockedUntil:active ? lock.expiresAt : null,
    mediaOpportunities:canMediaPhoto(player,user) ? activeMediaOpportunities(player,now).map(publicOpportunity) : [],
    venueAlertEligible:permitted && isMediaOpportunityEligible(player,now),
    candidateCount:ownsGame(player,user,now) ? (lock.candidates||[]).length : 0,
    mediaCandidateSubmitted:canMediaPhoto(player,user) && Boolean(activeGame(player,now)?.candidates?.some(item=>item.userId===user.id)),
    mediaCandidateMode:canMediaPhoto(player,user) && Boolean(activeGame(player,now)?.opportunityId),
    reservation:active && lock.kind==="game" && lock.userId===user.id ? {token:lock.token,expiresAt:lock.expiresAt} : null,
    totals: permitted && totals ? {...stats(totals),points:totals.goals+totals.assists,ppg:totals.games ? (totals.goals+totals.assists)/totals.games : 0} : null,
    reconciled: !!totals?.reconciled, officialTotals:permitted ? stats(player) : null,
    photo:photo ? photoDTO(photo) : null,
    games:permitted ? (player.preservedGames || []).slice(-10).reverse().map(safeGame) : [],
  };
}
router.get("/",async(req,res)=>res.json(await state(req.player,req.user)));
router.get("/candidates", async(req,res)=>{
  if(!ownsGame(req.player,req.user))return failure(res,"Only the member reserving this game may review its photo candidates.",403);
  res.json({candidates:await candidatePhotos(req.player,req.user)});
});
router.get("/history",async(req,res)=>{
  if (!canContribute(req.player,req.user)) return failure(res,"Access denied.",403);
  const offset=Math.max(0,Math.min(100000,parseInt(req.query.offset,10)||0));
  const games=(req.player.preservedGames||[]).slice().reverse();
  res.json({games:games.slice(offset,offset+25).map(safeGame),total:games.length});
});
// A media member's independent moments are their own private archive. They
// never change the current card or become an approved game photo automatically.
router.get("/editions",async(req,res)=>{
  if(!canMediaPhoto(req.player,req.user))return failure(res,"Access denied.",403);
  const offset=Math.max(0,Math.min(100000,parseInt(req.query.offset,10)||0));
  const filter={playerId:req.player.eliteId,contributorUserId:req.user.id,mediaEdition:{$exists:true}};
  const editions=await Photo.find(filter).select("_id contributorName mediaEdition createdAt committed").sort({createdAt:-1,_id:-1}).skip(offset).limit(25).lean();
  res.json({editions,total:await Photo.countDocuments(filter)});
});
router.get("/editions/:photoId",async(req,res)=>{
  if(!canMediaPhoto(req.player,req.user))return failure(res,"Access denied.",403);
  if(!/^[a-f0-9]{24}$/i.test(req.params.photoId))return failure(res,"Edition not found.",404);
  const edition=await Photo.findOne({_id:req.params.photoId,playerId:req.player.eliteId,contributorUserId:req.user.id,mediaEdition:{$exists:true}}).lean();
  if(!edition)return failure(res,"Edition not found.",404);
  res.json({...photoDTO(edition),mediaEdition:edition.mediaEdition});
});
router.get("/photos",async(req,res)=>{
  if(!canContribute(req.player,req.user)||!isKnownAdult(req.player))return failure(res,"Access denied.",403);
  const offset=Math.max(0,Math.min(100000,parseInt(req.query.offset,10)||0));
  const filter={playerId:req.player.eliteId,committed:true};
  const list=await Photo.find(filter).select("_id contributorName createdAt kind opportunityId").sort({createdAt:-1,_id:-1}).skip(offset).limit(25).lean();
  res.json({photos:list,total:await Photo.countDocuments(filter)});
});
router.get("/photos/:photoId",async(req,res)=>{
  if(!canContribute(req.player,req.user)||!isKnownAdult(req.player))return failure(res,"Access denied.",403);
  if(!/^[a-f0-9]{24}$/i.test(req.params.photoId))return failure(res,"Photo not found.",404);
  const photo=await Photo.findOne({_id:req.params.photoId,playerId:req.player.eliteId,committed:true}).lean();
  if(!photo)return failure(res,"Photo not found.",404);
  res.json({imageUrl:"data:image/jpeg;base64,"+photo.content,contributorName:photo.contributorName});
});
router.post("/reserve",async(req,res)=>{
  const now=new Date();
  if (!canContribute(req.player,req.user)) return failure(res,"Access denied.",403);
  if (currentTotals(req.player,now)?.reconciled) return failure(res,"Season totals have been finalized.");
  const existing=req.player.preservationLock;
  if(existing?.kind==="game" && existing.userId===req.user.id && +new Date(existing.expiresAt)>+now)
    return res.json(await state(req.player,req.user));
  const lock=lease(req.user,"game",now);
  const opportunity = makeMediaOpportunity(req.player,lock,now,req.body?.atVenue===true?req.body.venue:null);
  if (opportunity) lock.opportunityId = opportunity.id;
  const update = {$set:{preservationLock:lock}};
  if (opportunity) {
    // Retain only the still-live windows and append the new one atomically.
    update.$set.mediaPhotoOpportunities = [opportunity];
  }
  const updated=await Prospect.findOneAndUpdate({...playerFilter(req),...available(now),...quota(now),updatedAt:req.player.updatedAt},update,{new:true}).lean();
  if(!updated) return failure(res,"This player is reserved or has reached four statistical updates in seven days.");
  res.json(await state(updated,req.user));
});
router.delete("/reserve",async(req,res)=>{
  const opportunityId=req.player.preservationLock?.opportunityId;
  const released=await Prospect.updateOne({...playerFilter(req),"preservationLock.userId":req.user.id,"preservationLock.kind":"game","preservationLock.token":String(req.body.token||"")},{
    $unset:{preservationLock:1},
    ...(opportunityId?{$pull:{mediaPhotoOpportunities:{id:opportunityId}}}:{}),
  });
  if(released.modifiedCount&&opportunityId)await Photo.deleteMany({playerId:req.player.eliteId,opportunityId,committed:false,mediaEdition:{$exists:false}});
  res.json({success:true});
});
async function createPhoto(req,kind,opportunityId,purgeAt,mediaEdition) {
  const content=readPhoto(req.body);
  if(!content) return null;
  if(!canPhoto(req.player,req.user)) throw new Error("Photo upload requires verified adult status and photo permission.");
  return Photo.create({playerId:req.player.eliteId,content,kind,...(opportunityId?{opportunityId}:{}),...(purgeAt&&!mediaEdition?{purgeAt}:{}),...(mediaEdition?{mediaEdition}:{}),...contributor(req)});
}
router.post("/game",async(req,res)=>{
  if(!canContribute(req.player,req.user)) return failure(res,"Access denied.",403);
  let game,photo,selectedCandidate=false;
  const now=new Date();
  const lock={token:String(req.body.token||""),userId:req.user.id,kind:"game"};
  const previous=currentTotals(req.player,now);
  if(previous?.reconciled) return failure(res,"Season totals have been finalized.");
  if(req.player.preservationLock?.token!==lock.token || req.player.preservationLock?.userId!==lock.userId || req.player.preservationLock?.kind!==lock.kind || +new Date(req.player.preservationLock.expiresAt)<=+now)
    return failure(res,"Reservation expired. Reserve again.");
  const opportunityId=req.player.preservationLock?.opportunityId;
  const candidateId=req.body.candidateId;
  try {
    game=readGame(req.body,now);
    if(candidateId) {
      if(req.body.photo || typeof candidateId!=="string" || !/^[a-f0-9]{24}$/i.test(candidateId) || !canPhoto(req.player,req.user) ||
         !req.player.preservationLock.candidates?.some(item=>item.photoId===candidateId))
        return failure(res,"Choose one of this moment's photo candidates.",400);
      photo=await Photo.findOne({_id:candidateId,playerId:req.player.eliteId,opportunityId,kind:"media",committed:false}).lean();
      if(!photo)return failure(res,"That candidate is no longer available.",409);
      selectedCandidate=true;
      // The selected image must no longer be eligible for automatic pending-photo expiry.
      await Photo.updateOne({_id:photo._id},{$unset:{purgeAt:1}});
    } else {
      photo=await createPhoto(req,"game",opportunityId);
    }
  } catch(e){return failure(res,e.message,400);}
  const totals=stats(previous||req.player);
  totals.games++; totals.goals+=game.goals; totals.assists+=game.assists; totals.pim+=game.pim;
  const entry={...game,...contributor(req),createdAt:now,scope:scope(req.player,now),opportunityId:opportunityId||null,photoId:photo?String(photo._id):null,photoContributorName:photo?.contributorName||null};
  const filter={...playerFilter(req),...held(lock,new Date()),...quota(new Date()),"preservedGames.gameKey":{$ne:game.gameKey}, updatedAt:req.player.updatedAt,...(selectedCandidate?{"preservationLock.candidates.photoId":candidateId}:{})};
  const updated=await Prospect.findOneAndUpdate(filter,{
    $set:{preservationTotals:{...totals,scope:entry.scope,reconciled:false},...(photo?{currentPreservedPhoto:String(photo._id)}:{})},
    $push:{preservedGames:entry,enrichmentHistory:{enrichedAt:now,userId:req.user.id,workspaceId:req.user.workspaceId,name:req.user.name,kind:"game"}},
    $unset:{preservationLock:1},
    ...(opportunityId?{$pull:{mediaPhotoOpportunities:{id:opportunityId}}}:{}),
  },{new:true}).lean();
  if(!updated){if(photo&&!selectedCandidate)await Photo.deleteOne({_id:photo._id});return failure(res,"Game already preserved, reservation expired, or the card changed. Refresh and try again.");}
  if(photo)await Photo.updateOne({_id:photo._id},{$set:{committed:true},$unset:{purgeAt:1}});
  if(opportunityId)await Photo.deleteMany({playerId:req.player.eliteId,opportunityId,committed:false,mediaEdition:{$exists:false},...(photo?{_id:{$ne:photo._id}}:{})});
  res.json(await state(updated,req.user));
});
router.post("/photo",async(req,res)=>{
  if(!canMediaPhoto(req.player,req.user))return failure(res,"Certified Media access and verified adult photo permission required.",403);
  const now=new Date();
  const lock=activeGame(req.player,now);
  const requested=req.body.opportunityId;
  const editionOnly=req.body.editionOnly===true;
  const keepEdition=editionOnly || req.body.keepEdition===true;
  const mediaEdition=keepEdition?{createdAt:now,playerName:req.player.name,team:req.player.team,league:req.player.league,position:req.player.position,season:req.player.season,stats:stats(currentTotals(req.player,now)||req.player),statsSource:currentTotals(req.player,now)?"community":"official"}:null;
  const opportunity=lock?.opportunityId ? currentMediaOpportunity(req.player,lock.opportunityId,now) : null;
  if(!editionOnly && requested && (!opportunity || opportunity.id!==requested))return failure(res,"This moment has closed. You may still preserve a separate photo from the player card.");
  if(!editionOnly && lock && !opportunity)return failure(res,"This game reservation does not accept media photos.");
  let photo;
  try{
    photo=await createPhoto(req,"media",editionOnly?undefined:opportunity?.id,opportunity?new Date(+now+7*86400000):undefined,mediaEdition);
    if(!photo)throw new Error("Choose a photo.");
  }catch(e){return failure(res,e.message,400);}
  if(editionOnly)return res.json({...await state(req.player,req.user),photoSubmission:"edition",mediaEditionId:String(photo._id)});
  if(opportunity) {
    // An atomic reference in the reservation makes the candidate visible to the
    // preserver. If the moment closed during upload, delete the unreferenced image.
    const saved=await Prospect.findOneAndUpdate({...playerFilter(req),...held(lock,new Date()),
      "preservationLock.opportunityId":opportunity.id,
      "preservationLock.candidates.userId":{$ne:req.user.id},
      $expr:{$lt:[{$size:{$ifNull:["$preservationLock.candidates",[]]}},20]},
    },{$push:{"preservationLock.candidates":{photoId:String(photo._id),userId:req.user.id}}},{new:true,timestamps:false}).lean();
    if(!saved){
      if(keepEdition)return res.json({...await state(req.player,req.user),photoSubmission:"edition",mediaEditionId:String(photo._id)});
      await Photo.deleteOne({_id:photo._id});return failure(res,"The moment closed, the candidate list is full, or you already submitted a photo.");
    }
    return res.json({...await state(saved,req.user),photoSubmission:"candidate",...(keepEdition?{mediaEditionId:String(photo._id)}:{})});
  }
  // Photo-only preservation is independent of the statistical quota. Do not
  // allow a standalone request to bypass a reservation that started meanwhile.
  const updated=await Prospect.findOneAndUpdate({...playerFilter(req),$or:[
    {"preservationLock.kind":{$ne:"game"}},
    {"preservationLock.expiresAt":{$lte:new Date()}},
  ]},{$set:{currentPreservedPhoto:String(photo._id)}},{new:true,timestamps:false}).lean();
  if(!updated){
    if(keepEdition)return res.json({...await state(req.player,req.user),photoSubmission:"edition",mediaEditionId:String(photo._id)});
    await Photo.deleteOne({_id:photo._id});return failure(res,"A game reservation has just started. Refresh and submit a photo candidate.");
  }
  await Photo.updateOne({_id:photo._id},{$set:{committed:true}});
  res.json({...await state(updated,req.user),photoSubmission:"standalone",...(keepEdition?{mediaEditionId:String(photo._id)}:{})});
});
router.post("/equalize",async(req,res)=>{
  if(!canEqualize(req.player,req.user))return failure(res,"Only the verified player or guardian profile owner may finalize season totals.",403);
  const now=new Date();
  const previous=currentTotals(req.player,now);
  if(previous?.reconciled)return failure(res,"Season totals have already been finalized.");
  let totals;
  try{totals=readEqualization(req.body);}catch(e){return failure(res,e.message,400);}
  const entry={...totals,scope:scope(req.player,now),reconciled:true};
  const updated=await Prospect.findOneAndUpdate({...playerFilter(req),...available(now),updatedAt:req.player.updatedAt},{$set:{preservationTotals:entry},$push:{preservationReconciliations:{...entry,userId:req.user.id,createdAt:now,previous:previous||stats(req.player)}}},{new:true}).lean();
  if(!updated)return failure(res,"Card changed or is reserved. Try again later.");
  res.json(await state(updated,req.user));
});
export default router;
