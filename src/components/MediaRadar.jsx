import {useEffect,useState} from "react";
import {Link} from "react-router-dom";
import {getApproximateLocation,loadNearbyOpportunities,secondsLeft,formatRadarTime} from "../lib/mediaRadar";
import "./MediaRadar.css";

export default function MediaRadar({token}) {
  const [location,setLocation]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
  const [feed,setFeed]=useState({opportunities:[],offset:0}),[now,setNow]=useState(()=>Date.now());
  useEffect(()=>{
    if(!location||!token)return;
    let cancelled=false,controller=null;
    async function refresh(){
      if(document.hidden||controller)return;
      controller=new AbortController();
      try{
        const data=await loadNearbyOpportunities(token,location,controller.signal);
        if(!cancelled){setFeed({opportunities:data.opportunities||[],offset:Date.parse(data.serverNow)-Date.now()});setError("");}
      }catch(e){if(!cancelled&&e.name!=="AbortError")setError("Media Radar is temporarily unavailable.");}
      finally{controller=null;}
    }
    refresh();
    const poll=setInterval(refresh,10000),clock=setInterval(()=>setNow(Date.now()),1000);
    document.addEventListener("visibilitychange",refresh);
    return()=>{cancelled=true;controller?.abort();clearInterval(poll);clearInterval(clock);document.removeEventListener("visibilitychange",refresh);};
  },[location,token]);
  async function enable(){
    setBusy(true);setError("");
    try{const approximate=await getApproximateLocation();setLocation(approximate);setFeed({opportunities:[],offset:0});}
    catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  const live=location?feed.opportunities.filter(o=>secondsLeft(o.expiresAt,now+feed.offset)>0):[];
  return <aside className="media-radar" aria-label="Prospector Media Radar">
    <div className="media-radar-bar">
      <strong>📷 Prospector Media Radar</strong>
      {location?<><small>Nearby and rinkside opportunities · quiet alerts</small><button type="button" onClick={enable} disabled={busy}>Refresh location</button><button type="button" onClick={()=>{setLocation(null);setFeed({opportunities:[],offset:0});setError("");}}>Pause</button></>:<button type="button" disabled={busy} onClick={enable}>{busy?"Finding approximate location…":"Enable nearby alerts"}</button>}
    </div>
    {!location&&<small>Opt in with your approximate location. No continuous tracking.</small>}
    {error&&<small role="status">{error}</small>}
    {location&&<span className="media-radar-announcement" role="status" aria-live="polite">{live.length?live.length+" live photo "+(live.length===1?"opportunity":"opportunities"):"No live opportunities in your coverage zone."}</span>}
    {live.length>0&&<div className="media-radar-list">
      {live.map(o=><article key={o.id} className="media-radar-card">
        <header><span>Live photo opportunity</span><span className="radar-zone">{o.zone==="rinkside"?"Near arena":"Nearby · approximate"}</span></header>
        <strong>{o.playerName}</strong>{o.team&&<small>{o.team}</small>}
        <div className="radar-time"><small>Preservation window</small><strong>{formatRadarTime(secondsLeft(o.expiresAt,now+feed.offset))}</strong></div>
        <div className="radar-progress"><div style={{width:Math.min(100,secondsLeft(o.expiresAt,now+feed.offset)/9)+"%"}}/></div>
        <Link className="button-link" to={"/prospects/"+encodeURIComponent(o.playerId)+"?mediaMoment="+encodeURIComponent(o.id)+"#preserve-moment"}>Offer Game Photo</Link>
        <small>The preserver chooses the photo. Save your own media moment too.</small>
      </article>)}
    </div>}
  </aside>;
}
