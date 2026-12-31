import {useEffect,useState} from "react";
import {momentRequest} from "../lib/momentClient";
import {trackEvent} from "../lib/analytics";
import {getApproximateLocation} from "../lib/mediaRadar";
import "./PreserveMoment.css";

async function compressPhoto(file) {
  const image=new Image(),url=URL.createObjectURL(file);
  try{
    await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=url;});
    const canvas=document.createElement("canvas");
    for(let size=900;size>=200;size=Math.floor(size*.75)){
      const scale=Math.min(1,size/Math.max(image.width,image.height));
      canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
      const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
      for(const quality of [.85,.65,.45]){
        const content=canvas.toDataURL("image/jpeg",quality).split(",")[1];
        if(content?.length<=80000)return content;
      }
    }
    throw new Error("Choose a smaller image.");
  }finally{URL.revokeObjectURL(url);}
}
const initial=()=>({date:new Date().toLocaleDateString("en-CA"),opponent:"",goals:"0",assists:"0",pim:"0",credit:false,photoConsent:false,notInOfficialTotals:false});
export default function PreserveMoment({id,state,setState,mediaMoment=""}) {
  const [mode,setMode]=useState(()=>mediaMoment&&state?.canMediaPhoto?"photo":null),[form,setForm]=useState(initial),[photo,setPhoto]=useState(""),[busy,setBusy]=useState(false),[notice,setNotice]=useState(""),[now,setNow]=useState(()=>Date.now());
  const [targetOpportunity,setTargetOpportunity]=useState(mediaMoment);
  const [candidates,setCandidates]=useState([]),[selectedCandidate,setSelectedCandidate]=useState(""),[photoChoice,setPhotoChoice]=useState("none"),[editionOnly,setEditionOnly]=useState(false),[keepEdition,setKeepEdition]=useState(false),[editions,setEditions]=useState(null),[viewEdition,setViewEdition]=useState(null);
  const [history,setHistory]=useState(null),[photoHistory,setPhotoHistory]=useState(null),[archivedPhoto,setArchivedPhoto]=useState(null);
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);
  const remainingSeconds=Math.max(0,Math.ceil((new Date(state?.lockedUntil||0).getTime()-now)/1000));
  const own=Boolean(state?.reservation && remainingSeconds>0);
  const locked=remainingSeconds>0&&!own;
  const candidateMode=state?.mediaCandidateMode && remainingSeconds>0;
  useEffect(()=>{
    if(!own||mode!=="game")return;
    let active=true,inFlight=false;
    async function refresh(){
      if(inFlight)return;inFlight=true;
      try{const data=await momentRequest(id,"/candidates");if(active)setCandidates(data.candidates||[]);}catch{/* Reservation may have ended. */}
      finally{inFlight=false;}
    }
    refresh();const timer=setInterval(refresh,5000);return()=>{active=false;clearInterval(timer);};
  },[id,own,mode]);
  useEffect(()=>{
    if(mediaMoment&&state?.canMediaPhoto){
      const frame=requestAnimationFrame(()=>document.getElementById("preserve-moment")?.scrollIntoView({behavior:"smooth",block:"center"}));
      return()=>cancelAnimationFrame(frame);
    }
  },[mediaMoment,state?.canMediaPhoto]);
  const change=(key,value)=>setForm(f=>({...f,[key]:value}));
  async function action(path,method,body){
    setBusy(true);setNotice("");
    try{
      const result=await momentRequest(id,path,method,body);
      if(path==="/reserve"&&method==="DELETE")setState(await momentRequest(id));
      else setState(result);
      return result;
    }catch(error){
      setNotice(error.message);
      try{setState(await momentRequest(id));}catch{/* keep current display */}
      return false;
    }finally{setBusy(false);}
  }
  async function reserve(atVenue=false){
    let venue;
    if(atVenue){
      setBusy(true);
      try{venue=await getApproximateLocation();}
      catch(e){setNotice(e.message);setBusy(false);return;}
      finally{setBusy(false);}
    }
    if(await action("/reserve","POST",venue?{atVenue:true,venue}:{})){
      setMode("game");setForm(initial());setPhoto("");setPhotoChoice("none");setSelectedCandidate("");setCandidates([]);
    }
  }
  function openPhoto(onlyEdition=false){
    setMode("photo");setPhoto("");setForm(initial());setTargetOpportunity(!onlyEdition&&candidateMode?(state.mediaOpportunities?.[0]?.id||""):"");setEditionOnly(onlyEdition);setKeepEdition(false);setNotice("");
  }
  async function submit(event){
    event.preventDefault();
    const values={...form,photo:mode==="game"&&photoChoice!=="own"?undefined:photo||undefined};
    for(const key of ["goals","assists","pim","games"])if(key in values)values[key]=values[key]===""?null:Number(values[key]);
    const path=mode==="game"?"/game":mode==="photo"?"/photo":"/equalize";
    if(mode==="game"){
      values.token=state.reservation?.token;
      if(photoChoice==="media")values.candidateId=selectedCandidate;
    }
    if(mode==="photo"){
      values.editionOnly=editionOnly;values.keepEdition=keepEdition;
      if(!editionOnly&&targetOpportunity)values.opportunityId=targetOpportunity;
    }
    const result=await action(path,"POST",values);
    if(result){
      const eventName=mode==="game"?"game_moment_preserved":mode==="photo"?(result.photoSubmission==="candidate"?"media_photo_candidate_submitted":result.photoSubmission==="edition"?"media_moment_preserved":"media_photo_preserved"):"season_stats_equalized";
      trackEvent(eventName);
      setNotice(mode==="game"?(photoChoice==="none"?"Game preserved without a new photo.":"Game preserved. The chosen photograph and contributor credit are saved."):mode==="photo"?(result.photoSubmission==="candidate"?"Photo offered for this game. The preserver decides whether to use it.":result.photoSubmission==="edition"?"Your independent media moment is preserved. The current game card is unchanged.":"Photo preserved on the current card."):"Final season totals saved; original moments remain archived.");
      if(result.mediaEditionId){setEditions(null);try{setViewEdition(await momentRequest(id,"/editions/"+result.mediaEditionId));}catch{/* Reload available below. */}}
      setMode(null);setPhoto("");setCandidates([]);setSelectedCandidate("");setPhotoChoice("none");setHistory(null);setPhotoHistory(null);setArchivedPhoto(null);
    }
  }
  async function choosePhoto(event){
    const file=event.target.files?.[0];setPhoto("");
    if(!file)return;
    setBusy(true);
    try{setPhoto(await compressPhoto(file));setNotice("");}catch{setNotice("Choose a readable image file.");}
    finally{setBusy(false);}
  }
  if(!state)return null;
  return <section className="moment-panel" id="preserve-moment">
    {state.canContribute&&<>
      <button type="button" className="intel-button" disabled={busy||locked||(!own&&state.remaining===0)||state.reconciled} onClick={()=>own?setMode("game"):setMode("setup")}>{locked?"Moment reserved by another member":own?"Resume Preserve Moment":"Preserve Moment"}</button>
      <small>{state.remaining} of 4 statistical updates available (rolling 7 days). {remainingSeconds>0&&`Reservation: ${Math.floor(remainingSeconds/60)}:${String(remainingSeconds%60).padStart(2,"0")} remaining.`}</small>
    </>}
    {state.canMediaPhoto&&<>
      <button type="button" className="intel-button" disabled={busy||(candidateMode&&state.mediaCandidateSubmitted)} onClick={()=>openPhoto(false)}>{candidateMode?(state.mediaCandidateSubmitted?"Photo offered for review":"Offer Game Photo"):"Preserve Media Photo"}</button>
      <button type="button" className="intel-button" disabled={busy} onClick={()=>openPhoto(true)}>Preserve My Media Moment</button>
    </>}
    {mode==="setup"&&<div className="moment-form">
      <strong>Start the 15-minute reservation</strong>
      {state.venueAlertEligible&&<>
        <small>At the arena? Share your approximate location to notify certified media in the nearby game zone. Only share if you are at the game.</small>
        <button type="button" className="intel-button" disabled={busy} onClick={()=>reserve(true)}>At the game · alert nearby media</button>
      </>}
      <button type="button" className="intel-button" disabled={busy} onClick={()=>reserve(false)}>Start without location alerts</button>
      <button type="button" className="intel-button" disabled={busy} onClick={()=>setMode(null)}>Cancel</button>
    </div>}
    {state.canEqualize&&!state.reconciled&&<button type="button" className="intel-button" disabled={busy||remainingSeconds>0} onClick={()=>{setMode("equalize");setPhoto("");setForm({...initial(),...(state.totals||state.officialTotals),confirm:false});}}>Finalize Season Totals</button>}
    {state.photo&&<small>Current photo preserved by {state.photo.contributorName}</small>}
    {mode&&mode!=="setup"&&<form onSubmit={submit} className="moment-form">
      <strong>{mode==="game"?"Preserve this game":mode==="photo"?(editionOnly?"Preserve your own media moment":candidateMode?"Offer a photo for this game":"Update the current card photo"):"Equalize final season totals"}</strong>
      {mode==="game"&&<>
        <label>Game date<input type="date" required value={form.date} onChange={e=>change("date",e.target.value)}/></label>
        <label>Opponent<input required maxLength={120} value={form.opponent} onChange={e=>change("opponent",e.target.value)}/></label>
        <small>Games played: +1</small>
      </>}
      {mode!=="photo"&&<div className="moment-stats">{(mode==="equalize"?["games","goals","assists","pim"]:["goals","assists","pim"]).map(key=><label key={key}>{({games:"Games played",goals:"Goals",assists:"Assists",pim:"Penalty minutes"})[key]}<input type="number" min="0" max={mode==="equalize"?100000:key==="pim"?300:99} required value={form[key]} onChange={e=>change(key,e.target.value)}/></label>)}</div>}
      {mode==="game"&&<label className="moment-check"><input type="checkbox" required checked={form.notInOfficialTotals} onChange={e=>change("notInOfficialTotals",e.target.checked)}/> This game is not already counted in the current card totals.</label>}
      {mode==="equalize"&&<label className="moment-check"><input type="checkbox" required checked={form.confirm} onChange={e=>change("confirm",e.target.checked)}/> These are my final season totals. I understand this closes the season's community statistics, preserving all previous game contributions.</label>}
      {mode==="game"&&state.canPhoto&&<fieldset className="moment-photo-choices">
        <legend>Choose this moment's photo</legend>
        <label className="moment-check"><input type="radio" name="photoChoice" checked={photoChoice==="none"} onChange={()=>{setPhotoChoice("none");setSelectedCandidate("");}}/>Preserve without a photo</label>
        <label className="moment-check"><input type="radio" name="photoChoice" checked={photoChoice==="own"} onChange={()=>{setPhotoChoice("own");setSelectedCandidate("");}}/>Use my own photo</label>
        <small>Media candidates ({candidates.length}) · refreshed every few seconds. You can wait while the clock runs.</small>
        {candidates.map(candidate=><label className="moment-candidate" key={candidate.id}><input type="radio" name="photoChoice" checked={photoChoice==="media"&&selectedCandidate===candidate.id} onChange={()=>{setPhotoChoice("media");setSelectedCandidate(candidate.id);setPhoto("");}}/><img src={candidate.imageUrl} alt={"Candidate photo by "+candidate.contributorName}/><span>{candidate.contributorName}</span></label>)}
        <small>Your choice is final for this game only. Other media moments remain independent.</small>
      </fieldset>}
      {mode!=="equalize"&&state.canPhoto&&(mode!=="game"||photoChoice==="own")&&<>
        <label>{mode==="photo"?"Photo":"Photo (optional)"}<input type="file" accept="image/*" required={mode==="photo"||photoChoice==="own"} onChange={choosePhoto}/></label>
        {photo&&<img className="moment-preview" src={"data:image/jpeg;base64,"+photo} alt="Photo preview"/>}
        {photo&&<label className="moment-check"><input type="checkbox" required checked={form.photoConsent} onChange={e=>change("photoConsent",e.target.checked)}/> I have permission to share this photo on the player's card.</label>}
      </>}
      {mode==="photo"&&!editionOnly&&<label className="moment-check"><input type="checkbox" checked={keepEdition} onChange={e=>setKeepEdition(e.target.checked)}/> Also preserve my independent media moment, regardless of the game photo decision.</label>}
      {mode!=="equalize"&&<label className="moment-check"><input type="checkbox" checked={form.credit} onChange={e=>change("credit",e.target.checked)}/> Display my name as the contributor.</label>}
      <button className="intel-button" type="submit" disabled={busy||(mode==="game"&&(!own||(photoChoice==="own"&&!photo)||(photoChoice==="media"&&!selectedCandidate)))||(mode==="photo"&&!photo)}> {busy?"Saving…":"Save and preserve"}</button>
      <button className="intel-button" type="button" disabled={busy} onClick={async()=>{if(mode==="game"&&own)await action("/reserve","DELETE",{token:state.reservation.token});setMode(null);setPhoto("");}}>Cancel</button>
    </form>}
    {notice&&<p role="status">{notice}</p>}
    {state.games?.length>0&&<details><summary>Preserved games</summary>
      {(history?.games||state.games).map(game=><div key={game.date+game.opponent} className="moment-history"><strong>{game.date} · {game.opponent}</strong><small>{game.goals} G · {game.assists} A · {game.pim} PIM · {game.contributorName}{game.photoContributorName?(" · Photo: "+game.photoContributorName):""}</small></div>)}
      <button type="button" className="intel-button" onClick={async()=>{try{const offset=history?.games.length||0;const result=await momentRequest(id,"/history?offset="+offset);setHistory({games:[...(history?.games||[]),...result.games],total:result.total});}catch(e){setNotice(e.message);}}} disabled={history&&history.games.length>=history.total}>Load archived games</button>
    </details>}
    {state.photo&&<details><summary>Preserved photos</summary>
      {(photoHistory?.photos||[]).map(item=><div key={item._id} className="moment-history"><small>{new Date(item.createdAt).toLocaleDateString()} · {item.contributorName}</small><button type="button" className="intel-button" onClick={async()=>{try{setArchivedPhoto(await momentRequest(id,"/photos/"+item._id));}catch(e){setNotice(e.message);}}}>View photo</button></div>)}
      {archivedPhoto&&<img className="moment-preview" src={archivedPhoto.imageUrl} alt={"Preserved photo by "+archivedPhoto.contributorName}/>}
      <button type="button" className="intel-button" disabled={photoHistory&&photoHistory.photos.length>=photoHistory.total} onClick={async()=>{try{const result=await momentRequest(id,"/photos?offset="+(photoHistory?.photos.length||0));setPhotoHistory({photos:[...(photoHistory?.photos||[]),...result.photos],total:result.total});}catch(e){setNotice(e.message);}}}>Load archived photos</button>
    </details>}
    {state.canMediaPhoto&&<details open={viewEdition?true:undefined}><summary>My preserved media moments</summary>
      {(editions?.editions||[]).map(item=><div key={item._id} className="moment-history"><small>{new Date(item.createdAt).toLocaleString()} · {item.mediaEdition.playerName}</small><button type="button" className="intel-button" onClick={async()=>{try{setViewEdition(await momentRequest(id,"/editions/"+item._id));}catch(e){setNotice(e.message);}}}>View moment</button></div>)}
      {viewEdition&&<div className="moment-media-edition"><strong>{viewEdition.mediaEdition.playerName}</strong><img className="moment-preview" src={viewEdition.imageUrl} alt={"Preserved media photograph by "+viewEdition.contributorName}/><small>{viewEdition.mediaEdition.team} · {viewEdition.mediaEdition.season}</small><small>{viewEdition.mediaEdition.stats.games} GP · {viewEdition.mediaEdition.stats.goals} G · {viewEdition.mediaEdition.stats.assists} A · {viewEdition.mediaEdition.stats.pim} PIM</small><small>Photo: {viewEdition.contributorName} · {new Date(viewEdition.createdAt).toLocaleString()} · Statistics as of preservation</small></div>}
      <button type="button" className="intel-button" disabled={editions&&editions.editions.length>=editions.total} onClick={async()=>{try{const result=await momentRequest(id,"/editions?offset="+(editions?.editions.length||0));setEditions({editions:[...(editions?.editions||[]),...result.editions],total:result.total});}catch(e){setNotice(e.message);}}}>Load my moments</button>
    </details>}
    <button className="moment-refresh" type="button" disabled={busy} onClick={()=>action("","GET")}>Refresh preservation status</button>
  </section>;
}
