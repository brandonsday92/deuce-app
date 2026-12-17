import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { usePwa, AppUtilities } from "./pwa.jsx";
import {AppIcon,BottomNav,NativeSheet,LAST_VIEW_KEY,launchView,useIosViewportDiagnostic} from "./AppChrome.jsx";
import {GuideScreen,QuickReference,SettingsScreen} from "./GuideScreen.jsx";
import {PREF_KEY,readPrefs} from "./rules.js";
import {RECORD_KEY,loadRecord,attachIdentity,archiveGame,renameProfile,addProfile,backupPayload,validateBackup,mergeBackup,displayName,normalizeName} from "./record.js";
import {RecordScreen,ShareRecap,PerformanceDetails} from "./RecordScreen.jsx";

// ─── DESIGN SYSTEM v26 ─────────────────────────────────────────────────────────
const DS = {
  color: {
    bg:"#0D0D0D", bgSecondary:"#17181A", card:"#111214",
    text:"#F4F2EC", textSecondary:"#A7A9AC", textMuted:"#8A8C90",
    gold:"#C9A24E", brass:"#9F8455", goldLight:"#D9BA85",
    border:"#39342C", borderSubtle:"#262729",
    positive:"#8AB491", negative:"#C18E8E",
  },
  // Official physical deck colors; gold is a UI accent, not a normal suit.
  sigil:{ I:"#1E5B4A", II:"#4A6172", III:"#5A5D63", IV:"#7B1E28" },

  font:{ serif:"'Bebas Neue','Arial Narrow',sans-serif", sans:"'Inter','system-ui',sans-serif" },
  motion:{ slow:"0.5s cubic-bezier(0.4,0,0.2,1)", normal:"0.3s cubic-bezier(0.4,0,0.2,1)", fast:"0.15s cubic-bezier(0.4,0,0.2,1)" },
};

// Official faction-based suits. Display tints keep labels legible on the dark UI.
const SUIT_INFO = {
  I:   { name:"Vanguard",  pillar:"Vanguard Solutions", color:DS.sigil.I, ink:"#76B5A1" },
  II:  { name:"Oracle",    pillar:"Oracle Intelligence", color:DS.sigil.II, ink:"#91B0C6" },
  III: { name:"Shadow",    pillar:"The Orphanage", color:DS.sigil.III, ink:"#B4B7BD" },
  IV:  { name:"Sovereign", pillar:"The Accord", color:DS.sigil.IV, ink:"#DB8B94" },
};
const TEAM_COLORS = Object.entries(SUIT_INFO).map(([sigil,suit])=>({sigil,color:suit.ink,bg:`${suit.color}18`}));
const SUITS = Object.entries(SUIT_INFO).map(([sigil,suit])=>({id:suit.name.toLowerCase(),label:suit.name,pillar:suit.pillar,sigil,color:suit.color,ink:suit.ink}));

const FontLoader = () => {
  useEffect(()=>{ const l=document.createElement("link"); l.rel="stylesheet"; l.href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter:wght@300;400;500;600&display=swap"; document.head.appendChild(l); return ()=>l.remove(); },[]);
  return null;
};

// ─── SIGILS ───────────────────────────────────────────────────────────────────
function SigilI({size=20,color=DS.sigil.I,style}){
  return <svg width={size} height={size} viewBox="0 0 120 120" fill="none" style={{flexShrink:0,...style}} aria-hidden="true">
    <path d="M60 8 112 60 60 112 8 60Z M60 20 100 60 60 100 20 60Z" fill={color} fillRule="evenodd"/>
    <path d="M60 29 91 60 60 91 29 60Z M60 39 81 60 60 81 39 60Z M60 49 71 60 60 71 49 60Z M60 55 65 60 60 65 55 60Z" fill={color} fillRule="evenodd"/>
  </svg>;
}
function SigilII({size=20,color=DS.sigil.II,style}){
  return <svg width={size} height={size} viewBox="0 0 120 120" fill={color} style={{flexShrink:0,...style}} aria-hidden="true">
    <path d="M56 9 A51.2 51.2 0 0 0 56 111 L56 95 A35.2 35.2 0 0 1 56 25Z"/>
    <path d="M64 9 A51.2 51.2 0 0 1 64 111 L64 95 A35.2 35.2 0 0 0 64 25Z"/>
    <circle cx="60" cy="60" r="16"/>
  </svg>;
}
function SigilIII({size=20,color=DS.sigil.III,style}){
  return <svg width={size} height={size} viewBox="0 0 120 120" style={{flexShrink:0,...style}} aria-hidden="true">
    <path d="M60 5 108 32 108 88 60 115 12 88 12 32Z M60 21 94 40 94 80 60 99 26 80 26 40Z" fill={color} fillRule="evenodd"/>
    <path d="M60 32 84 46 84 74 60 88 36 74 36 46Z" stroke={color} strokeWidth="5" fill="none"/>
  </svg>;
}
// Everyday Sovereign: angular outer arrow and a separate faceted spear.
function SigilIV({size=20,color=DS.sigil.IV,style}){
  return <svg width={size} height={size} viewBox="0 0 120 120" style={{flexShrink:0,...style}} aria-hidden="true">
    <path d="M60 5 112 97 82 86 88 78 60 31 32 78 38 86 8 97Z" fill={color}/>
    <path d="M60 44 75 94 60 112 45 94Z" fill={color}/>
    <path d="M60 44 60 112 75 94Z M60 5 60 31 88 78 112 97Z" fill="#0D0D0D" opacity=".28"/>
  </svg>;
}

function Sigil({ which, size=20, color, style }) {
  const M = { I:SigilI, II:SigilII, III:SigilIII, IV:SigilIV };
  const C = M[which]; if(!C) return null;
  return <C size={size} color={color||SUIT_INFO[which]?.ink||DS.sigil[which]} style={style}/>;
}

// ─── GAME VARIANT CONFIG ──────────────────────────────────────────────────────
// Returns config object for a given player count + optional 6p structure
function getVariantConfig(playerCount, sixPlayerStructure="3teams") {
  switch(playerCount) {
    case 2: return { playerCount:2, teamSize:1, teamCount:2, cardCap:13, individual:true, hasFlipCard:true, structure:"individual" };
    case 3: return { playerCount:3, teamSize:1, teamCount:3, cardCap:13, individual:true, hasFlipCard:true, structure:"individual" };
    case 4: return { playerCount:4, teamSize:2, teamCount:2, cardCap:13, individual:false, hasFlipCard:false, structure:"2teams2" };
    case 6:
      if(sixPlayerStructure==="2teams") return { playerCount:6, teamSize:3, teamCount:2, cardCap:8, individual:false, hasFlipCard:true, structure:"2teams3" };
      return { playerCount:6, teamSize:2, teamCount:3, cardCap:8, individual:false, hasFlipCard:true, structure:"3teams2" };
    case 8: return { playerCount:8, teamSize:4, teamCount:2, cardCap:6, individual:false, hasFlipCard:true, structure:"2teams4" };
    default: return getVariantConfig(4);
  }
}

// Cards dealt in a given round for a variant
function cardsDealt(roundNumber, config) {
  return Math.min(roundNumber, config.cardCap);
}

// ─── SCORING ENGINE ───────────────────────────────────────────────────────────
function calcRoundScore(bid, actual) {
  if(actual >= bid) return bid*3 + (actual-bid);
  return -(bid*3);
}
function recalcAllRounds(rounds, teams) {
  const totals={};
  teams.forEach(t=>(totals[t.id]=0));
  return rounds.map(r=>{
    if(r.phase!=="complete") return r;
    const scores={};
    teams.forEach(t=>{
      scores[t.id]=calcRoundScore(r.teamBids[t.id]??0, r.actualTricks[t.id]??0);
      totals[t.id]=(totals[t.id]??0)+scores[t.id];
    });
    return {...r, scores, runningTotals:{...totals}};
  });
}

function getDealerForRound(seatOrder, players, initialSeatIdx, round) {
  const n = seatOrder.length;
  const idx = (initialSeatIdx+(round-1))%n;
  const id = seatOrder[idx];
  return players.find(p=>p.id===id)||players[0];
}

// ─── PERSISTENCE & GAME STATE ──────────────────────────────────────────────
// Same key as v20 so a deployment on the existing origin retains its save.
const SAVE_KEY="the_deuce_v2";
const SAVE_BACKUP_KEY="the_deuce_v20_backup";
// The v20 named suits map unambiguously. Older shape-only IDs are not guessed.
const LEGACY_SUITS={surface:"vanguard",clout:"oracle"};
const isFinished=g=>!!g&&g.rounds.every(r=>r.phase==="complete");
const needsTrump=g=>!!g&&g.config.playerCount===4&&g.currentRound===13&&!isFinished(g)&&!SUITS.some(s=>s.id===g.rounds[12].trumpSuit);
const sumValues=values=>Object.values(values).reduce((a,b)=>a+b,0);
function clockwiseBidders(seatOrder,dealerId,players){
  const i=seatOrder.indexOf(dealerId);
  return [...seatOrder.slice(i+1),...seatOrder.slice(0,i+1)].map(id=>players.find(p=>p.id===id)).filter(Boolean);
}
function firstLeader(bidders,bids){
  return bidders.reduce((best,p)=>!best||(bids[p.id]??0)>(bids[best.id]??0)?p:best,null);
}
function totalTricksFor(rounds,tid){return rounds.filter(r=>r.phase==="complete").reduce((s,r)=>s+(r.actualTricks?.[tid]??0),0);}
function getResults(game){
  const {teams,rounds}=game;
  const totals=rounds[12]?.runningTotals??{};
  const score=t=>totals[t.id]??0;
  const tricks=t=>totalTricksFor(rounds,t.id);
  const sorted=[...teams].sort((a,b)=>score(b)-score(a)||tricks(b)-tricks(a));
  const [first,second]=sorted;
  const margin=first&&second?score(first)-score(second):0;
  const trickMargin=first&&second?tricks(first)-tricks(second):0;
  const winner=first&&second&&(margin>0||(margin===0&&trickMargin>0))?first:null;
  const tied=first?sorted.filter(t=>score(t)===score(first)&&tricks(t)===tricks(first)):[];
  return {totals,sorted,winner,margin,trickMargin,tied};
}
function validCounts(values,ids,max){
  return values&&ids.every(id=>Number.isInteger(values[id])&&values[id]>=0&&values[id]<=max);
}
function makeRound(n){return{roundNumber:n,phase:"bidding",bids:{},teamBids:{},actualTricks:{},scores:{},runningTotals:{},trumpSuit:null};}
function initGame(players,teams,seatOrder,initialSeatIdx=0,config){
  return {schemaVersion:21,players,teams,config,seatOrder:seatOrder||players.map(p=>p.id),initialSeatIdx,currentRound:1,rounds:Array.from({length:13},(_,i)=>makeRound(i+1))};
}
function migrateGame(g){
  if(!g||!Array.isArray(g.players)||!Array.isArray(g.teams)||!Array.isArray(g.rounds)||g.rounds.length!==13||!Array.isArray(g.seatOrder)||![2,3,4,6,8].includes(g.players.length)||!Number.isInteger(g.currentRound)||g.currentRound<1||g.currentRound>13)throw Error("Unrecognized save");
  const config=getVariantConfig(g.players.length,g.config?.structure==="2teams3"?"2teams":"3teams");
  if(g.teams.length!==config.teamCount||g.teams.some(t=>!Array.isArray(t.playerIds)||t.playerIds.length!==config.teamSize)||g.seatOrder.length!==g.players.length||new Set(g.seatOrder).size!==g.players.length||!g.seatOrder.every(id=>g.players.some(p=>p.id===id)))throw Error("Invalid saved seating");
  if(!Number.isInteger(g.initialSeatIdx)||g.initialSeatIdx<0||g.initialSeatIdx>=g.players.length)throw Error("Invalid saved dealer");
  const teams=g.teams.map(t=>config.individual?{...t,name:g.players.find(p=>p.id===t.playerIds[0])?.name??t.name}:t);
  const rounds=g.rounds.map((r,i)=>{
    if(!r||r.roundNumber!==i+1||!["bidding","tricks","complete"].includes(r.phase))throw Error("Invalid saved round");
    const trump=LEGACY_SUITS[r.trumpSuit]??r.trumpSuit??null;
    const next={...makeRound(i+1),...r,trumpSuit:SUITS.some(s=>s.id===trump)?trump:null};
    if(next.phase==="complete"&&(!validCounts(next.bids,g.players.map(p=>p.id),cardsDealt(i+1,config))||!validCounts(next.actualTricks,teams.map(t=>t.id),cardsDealt(i+1,config))||sumValues(next.actualTricks)!==cardsDealt(i+1,config)))throw Error("Invalid completed round");
    return next;
  });
  return {...g,schemaVersion:21,config,teams,rounds:recalcAllRounds(rounds,teams)};
}
function loadGame(){
  try{
    const raw=localStorage.getItem(SAVE_KEY);
    if(!raw)return {game:null,error:null};
    const parsed=JSON.parse(raw),game=migrateGame(parsed);
    if(parsed.schemaVersion!==21&&!localStorage.getItem(SAVE_BACKUP_KEY)){
      try{localStorage.setItem(SAVE_BACKUP_KEY,raw);}catch{/* preserve original active save if backup is unavailable */}
    }
    return {game,error:null};
  }catch{return {game:null,error:"Your saved game could not be read. The existing browser data has not been deleted."};}
}
function saveGame(g){try{localStorage.setItem(SAVE_KEY,JSON.stringify(g));return true;}catch{return false;}}
function updateRound(g,fn){const rounds=[...g.rounds],i=g.currentRound-1;rounds[i]=fn(rounds[i]);return {...g,rounds};}
function applyGameAction(g,action){
  const r=g.rounds[g.currentRound-1],max=cardsDealt(g.currentRound,g.config),pids=g.players.map(p=>p.id),tids=g.teams.map(t=>t.id);
  const allowed=(id,value,ids)=>ids.includes(id)&&Number.isInteger(value)&&value>=0&&value<=max;
  if(action.type==="setTrump")return needsTrump(g)&&SUITS.some(s=>s.id===action.suit)?updateRound(g,r=>({...r,trumpSuit:action.suit})):g;
  if(needsTrump(g))return g;
  if(action.type==="draftBid"&&r.phase==="bidding"&&allowed(action.id,action.value,pids))return updateRound(g,r=>({...r,bids:{...r.bids,[action.id]:action.value}}));
  if(action.type==="draftTrick"&&r.phase==="tricks"&&allowed(action.id,action.value,tids))return updateRound(g,r=>({...r,actualTricks:{...r.actualTricks,[action.id]:action.value}}));
  // Record both sides atomically when the table has two teams.
  if(action.type==="draftTrickPair"&&r.phase==="tricks"&&tids.length===2&&allowed(action.id,action.value,tids)){
    const other=tids.find(id=>id!==action.id);
    return updateRound(g,r=>({...r,actualTricks:{[action.id]:action.value,[other]:max-action.value}}));
  }
  if(action.type==="lockBids"&&r.phase==="bidding"){
    const bids=Object.fromEntries(pids.map(id=>[id,r.bids[id]??0]));
    if(!validCounts(bids,pids,max))return g;
    const teamBids=Object.fromEntries(g.teams.map(t=>[t.id,t.playerIds.reduce((sum,id)=>sum+bids[id],0)]));
    return updateRound(g,r=>({...r,bids,teamBids,phase:"tricks"}));
  }
  if(action.type==="completeRound"&&r.phase==="tricks"){
    const actualTricks=Object.fromEntries(tids.map(id=>[id,r.actualTricks[id]??0]));
    if(!validCounts(actualTricks,tids,max)||sumValues(actualTricks)!==max)return g;
    const next=updateRound(g,r=>({...r,actualTricks,phase:"complete"}));
    return {...next,rounds:recalcAllRounds(next.rounds,g.teams)};
  }
  if(action.type==="editBids"&&r.phase==="tricks")return updateRound(g,r=>({...r,phase:"bidding"})); // preserve all entered numbers
  if(action.type==="nextRound"&&r.phase==="complete"&&g.currentRound<13)return {...g,currentRound:g.currentRound+1};
  if(action.type==="undo"&&r.phase==="bidding"&&g.currentRound>1){
    const rounds=[...g.rounds],i=g.currentRound-1;
    rounds[i-1]=makeRound(g.currentRound-1);rounds[i]=makeRound(g.currentRound);
    return {...g,currentRound:g.currentRound-1,rounds};
  }
  if(action.type==="editRound"){
    const i=action.roundNumber-1,old=g.rounds[i];if(old?.phase!=="complete")return g;
    const cap=cardsDealt(action.roundNumber,g.config),bids=action.bids,actualTricks=action.tricks;
    if(!validCounts(bids,pids,cap)||!validCounts(actualTricks,tids,cap)||sumValues(actualTricks)!==cap)return g;
    const teamBids=Object.fromEntries(g.teams.map(t=>[t.id,t.playerIds.reduce((sum,id)=>sum+bids[id],0)]));
    const rounds=[...g.rounds];rounds[i]={...old,bids:{...bids},teamBids,actualTricks:{...actualTricks}};
    return {...g,rounds:recalcAllRounds(rounds,g.teams)};
  }
  return g;
}

// ─── PRIMITIVES ───────────────────────────────────────────────────────────────
function Rule({style}){return <div style={{height:"1px",background:DS.color.border,width:"100%",...style}}/>;}
function EyeBrow({children,color=DS.color.textMuted,style}){return <div style={{fontFamily:DS.font.sans,fontSize:11,fontWeight:500,letterSpacing:"0.18em",textTransform:"uppercase",color,...style}}>{children}</div>;}
function Display({children,size=48,weight=400,italic=false,color=DS.color.text,style}){return <div style={{fontFamily:DS.font.serif,fontSize:size,fontWeight:weight,fontStyle:italic?"italic":"normal",color,letterSpacing:"0.01em",lineHeight:1.05,...style}}>{children}</div>;}
function UI({children,size=14,weight=400,color=DS.color.textSecondary,style}){return <div style={{fontFamily:DS.font.sans,fontSize:size,fontWeight:weight,color,lineHeight:1.5,...style}}>{children}</div>;}

function AnimatedNumber({value,size=20,color}){
  const [delta,setDelta]=useState(null);const [show,setShow]=useState(false);const prev=useRef(value);
  useEffect(()=>{const diff=value-prev.current;if(diff!==0&&prev.current!==0){setDelta(diff);setShow(true);setTimeout(()=>setShow(false),1600);}prev.current=value;},[value]);
  const fmt=n=>n>0?`+${n}`:n<0?`−${Math.abs(n)}`:"0";
  const dc=color||(value>0?DS.color.positive:value<0?DS.color.negative:DS.color.textSecondary);
  return <div style={{position:"relative",display:"inline-block"}}>{show&&delta!==null&&<span style={{position:"absolute",top:-14,left:"50%",transform:"translateX(-50%)",fontSize:10,fontFamily:DS.font.sans,fontWeight:500,color:delta>0?DS.color.positive:DS.color.negative,whiteSpace:"nowrap"}}>{fmt(delta)}</span>}<span style={{fontFamily:DS.font.sans,fontSize:size,fontWeight:300,color:dc,letterSpacing:"-0.02em"}}>{value<0?`−${Math.abs(value)}`:value}</span></div>;
}

function Stepper({value,onChange,min=0,max=13}){
  const btn=(label,action,disabled)=><button type="button" disabled={disabled} aria-label={label==="+"?"Increase":"Decrease"} onClick={action} style={{width:44,height:44,background:disabled?"transparent":DS.color.bgSecondary,border:`1px solid ${disabled?DS.color.borderSubtle:DS.color.border}`,color:disabled?DS.color.textMuted:DS.color.goldLight,fontFamily:DS.font.sans,fontSize:22,fontWeight:400,cursor:disabled?"default":"pointer",display:"flex",alignItems:"center",justifyContent:"center",transition:`all ${DS.motion.fast}`,flexShrink:0,borderRadius:0,WebkitTapHighlightColor:"transparent"}}>{label}</button>;
  return <div style={{display:"flex",alignItems:"center",gap:10}}>{btn("−",()=>onChange(value-1),value<=min)}<span style={{fontFamily:DS.font.sans,fontSize:26,fontWeight:500,color:DS.color.text,minWidth:36,textAlign:"center",letterSpacing:"-0.02em"}}>{value}</span>{btn("+",()=>onChange(value+1),value>=max)}</div>;
}

function Btn({label,onClick,variant="primary",disabled=false}){
  const [hover,setHover]=useState(false);
  const base={fontFamily:DS.font.sans,fontWeight:600,cursor:disabled?"default":"pointer",fontSize:12,letterSpacing:"0.15em",textTransform:"uppercase",padding:"16px 20px",width:"100%",transition:`all ${DS.motion.normal}`,opacity:disabled?0.3:1,borderRadius:0,WebkitTapHighlightColor:"transparent",minHeight:58};
  const variants={
    primary:{background:hover&&!disabled?DS.color.gold:"#282218",border:`1px solid ${DS.color.gold}`,color:hover&&!disabled?DS.color.bg:DS.color.goldLight},
    secondary:{background:hover&&!disabled?"rgba(255,255,255,0.04)":"transparent",border:`1px solid ${DS.color.border}`,color:hover&&!disabled?DS.color.text:DS.color.textSecondary},
    ghost:{background:"transparent",border:"none",color:hover&&!disabled?DS.color.textSecondary:DS.color.textMuted,width:"auto",padding:"12px 0",minHeight:"auto"},
  };
  return <button type="button" disabled={disabled} onClick={onClick} onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} style={{...base,...variants[variant]}}>{label}</button>;
}

function FadeIn({children,delay=0,style}){
  const [v,setV]=useState(false);
  useEffect(()=>{const t=setTimeout(()=>setV(true),delay);return()=>clearTimeout(t);},[delay]);
  return <div className="app-fade" style={{opacity:v?1:0,transform:v?"translateY(0)":"translateY(8px)",transition:`opacity ${DS.motion.slow},transform ${DS.motion.slow}`,...style}}>{children}</div>;
}

function Sheet({visible,onClose,title,children}){
  return visible?<NativeSheet onClose={onClose} title={title}>{children}</NativeSheet>:null;
}

function PrecisionBar({entered,required}){
  const pct=Math.min(entered/Math.max(required,1),1);
  const over=entered>required,valid=entered===required;
  const color=over?DS.color.negative:valid?DS.color.positive:DS.color.border;
  const msg=valid?`${entered} of ${required}  ·  All tricks recorded`:over?`${entered} of ${required}  ·  Reduce by ${entered-required}`:`${entered} of ${required}  ·  ${required-entered} remaining`;
  return <div style={{margin:"16px 0"}}><div style={{height:2,background:DS.color.borderSubtle,width:"100%",position:"relative",borderRadius:1}}><div style={{position:"absolute",left:0,top:0,height:"100%",width:`${pct*100}%`,background:color,transition:`width ${DS.motion.normal},background ${DS.motion.fast}`,borderRadius:1}}/></div><div style={{marginTop:8,fontFamily:DS.font.sans,fontSize:12,fontWeight:500,letterSpacing:"0.08em",color:valid?DS.color.positive:over?DS.color.negative:DS.color.textSecondary,textAlign:"center"}}>{msg}</div></div>;
}

// ─── TRUMP SELECTOR (Round 13, 4-player only) ─────────────────────────────────
function TrumpSelector({dealerName, onSelect, onRules, onExit}){
  const [selected, setSelected] = useState(null);
  return (
    <div className="app-scroll app-centered" style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",padding:"40px 28px"}}>
      <FadeIn>
        <EyeBrow color={DS.color.gold} style={{textAlign:"center",marginBottom:16}}>Round XIII</EyeBrow>
        <Display size={26} weight={400} style={{textAlign:"center",marginBottom:8}}>Choose Trump</Display>
        <UI color={DS.color.textMuted} style={{textAlign:"center",marginBottom:40}}>
          {dealerName} — select the dominant suit for the final round.
        </UI>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:40}}>
          {SUITS.map(suit=>{
            const isSelected=selected===suit.id;
            return (
              <div key={suit.id} onClick={()=>setSelected(suit.id)}
                style={{padding:"20px 16px",textAlign:"center",cursor:"pointer",
                  border:`1px solid ${isSelected?DS.color.gold:DS.color.border}`,
                  background:isSelected?"rgba(201,162,78,0.08)":"transparent",
                  transition:`all ${DS.motion.normal}`}}>
                <Sigil which={suit.sigil} size={28} color={suit.ink} style={{margin:"0 auto 10px"}}/>
                <div style={{fontFamily:DS.font.serif,fontSize:15,letterSpacing:"0.04em",
                  color:isSelected?DS.color.text:suit.ink}}>{suit.label}</div>
                <div style={{fontFamily:DS.font.sans,fontSize:9,letterSpacing:"0.1em",textTransform:"uppercase",
                  color:DS.color.textMuted,marginTop:3}}>{suit.pillar}</div>
              </div>
            );
          })}
        </div>
        <Btn label="Confirm Trump" onClick={()=>selected&&onSelect(selected)} disabled={!selected}/><button type="button" className="guide-action" onClick={onRules}>Trump rules</button>
      </FadeIn>
      <button type="button" className="native-secondary" onClick={onExit}>Save &amp; exit</button>
    </div>
  );
}

// ─── TEAM CARD (generalized: 1-4 players per team) ────────────────────────────
function TeamCard({team,players,cardsThisRound,phase,bids,tricks,onBidChange,onTricksChange,runningTotal,teamIndex}){
  const meta=TEAM_COLORS[teamIndex%TEAM_COLORS.length];
  const teamPlayers=players.filter(p=>team.playerIds.includes(p.id));
  const teamBid=teamPlayers.reduce((s,p)=>s+(bids[p.id]??0),0);
  const teamTricks=tricks[team.id]??0;
  const roundScore=phase==="complete"?calcRoundScore(teamBid,teamTricks):null;
  const scoreColor=roundScore===null?DS.color.textMuted:roundScore>=0?DS.color.positive:DS.color.negative;
  const totalColor=runningTotal>0?DS.color.positive:runningTotal<0?DS.color.negative:DS.color.textSecondary;
  return (
    <div className="team-panel" style={{background:DS.color.card,border:`1px solid ${DS.color.border}`,borderTop:`2px solid ${meta.color}`,marginBottom:12}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"14px 18px 12px"}}>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <Sigil which={meta.sigil} size={16} color={meta.color}/>
          <div>
            <EyeBrow color={meta.color} style={{marginBottom:2}}>{team.name}</EyeBrow>
            <div style={{fontFamily:DS.font.serif,fontSize:13,fontWeight:400,color:DS.color.textSecondary,letterSpacing:"0.02em"}}>{teamPlayers.map(p=>p.name).join("  ·  ")}</div>
          </div>
        </div>
        <div style={{textAlign:"right"}}>
          <EyeBrow style={{marginBottom:2}}>Total</EyeBrow>
          <AnimatedNumber value={runningTotal} size={28} color={totalColor}/>
        </div>
      </div>
      <Rule/>
      <div style={{padding:"2px 18px"}}>
        {teamPlayers.map((player,i)=>(
          <div key={player.id}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",minHeight:52}}>
              <div style={{fontFamily:DS.font.sans,fontSize:16,fontWeight:400,color:DS.color.text,minWidth:0,overflowWrap:"anywhere",paddingRight:8}}>{player.name}</div>
              {phase==="bidding"?(
                <Stepper value={bids[player.id]??0} onChange={val=>onBidChange(player.id,val)} min={0} max={cardsThisRound}/>
              ):(
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <EyeBrow>Bid</EyeBrow>
                  <span style={{fontFamily:DS.font.sans,fontSize:19,fontWeight:400,color:meta.color}}>{bids[player.id]??0}</span>
                </div>
              )}
            </div>
            {i<teamPlayers.length-1&&<Rule/>}
          </div>
        ))}
      </div>
      <Rule/>
      <div className="team-metrics" style={{display:"flex",padding:"12px 10px"}}>
        {[
          {label:"Contract",content:<span style={{fontFamily:DS.font.sans,fontSize:22,fontWeight:400,color:DS.color.text,letterSpacing:"-0.02em"}}>{teamBid}</span>},
          {label:"Tricks",content:phase==="tricks"?<Stepper value={tricks[team.id]??0} onChange={val=>onTricksChange(team.id,val)} min={0} max={cardsThisRound}/>:<span style={{fontFamily:DS.font.sans,fontSize:22,fontWeight:400,color:phase==="complete"?DS.color.text:DS.color.textMuted,letterSpacing:"-0.02em"}}>{phase==="complete"?teamTricks:"—"}</span>},
          {label:"Round",content:<span style={{fontFamily:DS.font.sans,fontSize:22,fontWeight:400,color:scoreColor,letterSpacing:"-0.02em"}}>{roundScore===null?"—":roundScore>0?`+${roundScore}`:roundScore<0?`−${Math.abs(roundScore)}`:"0"}</span>},
        ].map((s,i)=>(
          <div key={i} style={{flex:i===1&&phase==="tricks"?"0 0 auto":1,minWidth:0,padding:"0 4px",textAlign:"center",borderLeft:i>0?`1px solid ${DS.color.border}`:"none"}}>
            <EyeBrow style={{marginBottom:5}}>{s.label}</EyeBrow>
            {s.content}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── SEATING VALIDATION ──────────────────────────────────────────────────────
function isValidSeating(seats,teams){
  if(!teams||!teams.length)return true;
  const n=seats.length;
  const membership=new Map(teams.flatMap((t,ti)=>(t.slotIndices||[]).map(id=>[String(id),ti])));
  if(new Set(seats).size!==n||seats.some(id=>!membership.has(String(id))))return false;
  const oppositePairs=teams.length*2===n&&teams.every(t=>t.slotIndices.length===2);
  for(let i=0;i<n;i++){
    const team=membership.get(String(seats[i]));
    if(oppositePairs){if(membership.get(String(seats[(i+n/2)%n]))!==team)return false;}
    else if(membership.get(String(seats[(i+1)%n]))===team)return false;
  }
  return true;
}
function proposedSeatSwap(seats,teams,a,b){
  const next=[...seats];[next[a],next[b]]=[next[b],next[a]];
  if(isValidSeating(next,teams))return next;
  // For opposite-pair variants, swap the corresponding partners as well.
  if(teams?.length*2===seats.length&&teams.every(t=>t.slotIndices.length===2)){
    const x=(a+seats.length/2)%seats.length,y=(b+seats.length/2)%seats.length;
    [next[x],next[y]]=[next[y],next[x]];
    if(isValidSeating(next,teams))return next;
  }
  return null;
}

// ─── SEATING VISUAL ───────────────────────────────────────────────────────────
// Renders an SVG polygon seating chart for 2-8 players
function SeatingChart({playerCount, seats, teams, names, dealerSeatIdx, onSwapSeats, onSetDealer}){
  const cx=160, cy=140, r=96;
  const svgRef = useRef(null);

  // Seat positions in SVG coordinates
  const seatPositions = seats.map((_,i)=>{
    const angle = (2*Math.PI*i/playerCount) - Math.PI/2;
    return { x: cx + r*Math.cos(angle), y: cy + r*Math.sin(angle) };
  });

  const [draggingSeat, setDraggingSeat] = useState(null);
  const [overSeat, setOverSeat] = useState(null);
  const [error, setError] = useState(null);
  // Track whether the pointer moved enough to count as a drag (not a tap)
  const dragMoved = useRef(false);
  const touchStartPos = useRef(null);

  const showError = (msg) => {
    setError(msg);
    setTimeout(() => setError(null), 2400);
  };

  // Convert a client coordinate to the nearest seat index (within hit radius)
  const getSeatAtClientPos = (clientX, clientY) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    // Scale from client space to SVG viewBox space
    const scaleX = 320 / rect.width;
    const scaleY = 280 / rect.height;
    const svgX = (clientX - rect.left) * scaleX;
    const svgY = (clientY - rect.top) * scaleY;
    // Find the closest seat within 36px (SVG units)
    let closest = null, minDist = 36;
    seatPositions.forEach((pos, si) => {
      const dist = Math.sqrt((svgX - pos.x)**2 + (svgY - pos.y)**2);
      if (dist < minDist) { minDist = dist; closest = si; }
    });
    return closest;
  };

  const attemptSwap = (fromSeat,toSeat) => {
    if(fromSeat===null||toSeat===null||fromSeat===toSeat)return;
    if(proposedSeatSwap(seats,teams,fromSeat,toSeat))onSwapSeats(fromSeat,toSeat);
    else showError("Seating must keep teammates correctly spaced.");
  };

  // ── Unified pointer handlers (work for both mouse and touch) ──────────────

  const handlePointerDown = (si, clientX, clientY) => {
    setDraggingSeat(si);
    setOverSeat(null);
    dragMoved.current = false;
    touchStartPos.current = { x: clientX, y: clientY };
  };

  const handlePointerMove = (clientX, clientY) => {
    if (draggingSeat === null) return;
    // Only count as drag if moved more than 8px from start
    const start = touchStartPos.current;
    if (start) {
      const dist = Math.sqrt((clientX-start.x)**2 + (clientY-start.y)**2);
      if (dist > 8) dragMoved.current = true;
    }
    if (!dragMoved.current) return;
    const target = getSeatAtClientPos(clientX, clientY);
    setOverSeat(target !== draggingSeat ? target : null);
  };

  const handlePointerUp = (clientX, clientY) => {
    if (draggingSeat === null) { return; }
    if (!dragMoved.current) {
      // It was a tap — set dealer
      onSetDealer(draggingSeat);
    } else {
      // It was a drag — attempt swap
      const target = getSeatAtClientPos(clientX, clientY);
      if (target !== null && target !== draggingSeat) {
        attemptSwap(draggingSeat, target);
      }
    }
    setDraggingSeat(null);
    setOverSeat(null);
    dragMoved.current = false;
    touchStartPos.current = null;
  };

  // Partner connection lines
  const partnerLines = [];
  if (teams) {
    teams.forEach((team, ti) => {
      const meta = TEAM_COLORS[ti % TEAM_COLORS.length];
      const memberSeats = seats
        .map((s, si) => ({ s, si }))
        .filter(({ s }) => (team.slotIndices || []).includes(parseInt(s)));
      if (memberSeats.length === 2) {
        const a = seatPositions[memberSeats[0].si], b = seatPositions[memberSeats[1].si];
        partnerLines.push(<line key={`${ti}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={meta.color} strokeWidth="1" strokeDasharray="4 3" opacity="0.35"/>);
      } else {
        for (let i = 0; i < memberSeats.length; i++) {
          const a = seatPositions[memberSeats[i].si];
          const b = seatPositions[memberSeats[(i+1) % memberSeats.length].si];
          partnerLines.push(<line key={`${ti}-${i}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={meta.color} strokeWidth="1" strokeDasharray="4 3" opacity="0.25"/>);
        }
      }
    });
  }

  // Name display strategy for SVG seat circles:
  // 1. Use the FULL name split across two lines if needed
  // 2. Line 1: first word (or first 9 chars if single long word)
  // 3. Line 2: remainder (first letter of each subsequent word, or next word if short)
  // 4. Never append numerals — team color arc already disambiguates visually
  // 5. Font shrinks for longer first words
  const getSeatLines = (playerIdx) => {
    const full = (names[parseInt(playerIdx)]?.trim()) || "?";
    const words = full.split(" ").filter(Boolean);
    if (words.length === 1) {
      // Single word — show on one line, scale font if long
      return { line1: words[0], line2: null };
    }
    // Multi-word — first word on line 1, rest abbreviated on line 2
    const line1 = words[0];
    // Line 2: remaining words joined (up to 2 more words, each up to their full length)
    const rest = words.slice(1).join(" ");
    const line2 = rest.length <= 8 ? rest : rest.substring(0, 7) + "…";
    return { line1, line2 };
  };
  // Font size for line 1 based on character count
  const getLine1FontSize = (word) => {
    if (word.length <= 5) return 10;
    if (word.length <= 7) return 9;
    if (word.length <= 9) return 8;
    return 7;
  };

  return (
    <div className="seating-panel" style={{
      position:"relative", userSelect:"none", WebkitUserSelect:"none",
      touchAction: draggingSeat !== null ? "none" : "auto",
    }}>
      <svg
        ref={svgRef}
        width="320" height="280" viewBox="0 0 320 280"
        style={{ display:"block", width:"100%", maxWidth:320, height:"auto", margin:"0 auto", touchAction:"none", WebkitTapHighlightColor:"transparent" }}
        onMouseMove={e => handlePointerMove(e.clientX, e.clientY)}
        onMouseUp={e => handlePointerUp(e.clientX, e.clientY)}
        onMouseLeave={() => { setDraggingSeat(null); setOverSeat(null); dragMoved.current=false; }}
        onTouchMove={e => { e.preventDefault(); const t=e.touches[0]; handlePointerMove(t.clientX, t.clientY); }}
        onTouchEnd={e => { e.preventDefault(); const t=e.changedTouches[0]; handlePointerUp(t.clientX, t.clientY); }}
        onTouchCancel={() => { setDraggingSeat(null); setOverSeat(null); dragMoved.current=false; }}
      >
        {/* Table */}
        <circle cx={cx} cy={cy} r={39} fill={DS.color.bgSecondary} stroke={DS.color.brass} strokeWidth=".8"/><circle cx={cx} cy={cy} r={33} fill="none" stroke={DS.color.border} strokeWidth="1"/>
        <text x={cx} y={cy+4} textAnchor="middle" fontFamily={DS.font.serif} fontSize="10" fill={DS.color.textMuted} letterSpacing="1">TABLE</text>
        {/* Partner lines */}
        {partnerLines}
        {/* Seats */}
        {seats.map((playerIdx, si) => {
          const pos = seatPositions[si];
          const isDealer = si === dealerSeatIdx;
          const isOver = overSeat === si;
          const isDragging = draggingSeat === si;
          const teamIdx = teams
            ? teams.findIndex(t => (t.slotIndices||[]).includes(parseInt(playerIdx)))
            : parseInt(playerIdx);
          const meta = TEAM_COLORS[Math.max(0, teamIdx) % TEAM_COLORS.length];
          return (
            <g key={si}
              style={{ cursor:"pointer", WebkitTapHighlightColor:"transparent" }}
              onMouseDown={e => { e.preventDefault(); handlePointerDown(si, e.clientX, e.clientY); }}
              onTouchStart={e => { e.preventDefault(); const t=e.touches[0]; handlePointerDown(si, t.clientX, t.clientY); }}
            >
              {/* Hit area — larger than visible circle for easy tapping */}
              <circle cx={pos.x} cy={pos.y} r={36} fill="transparent"/>
              {/* Seat circle */}
              <circle
                cx={pos.x} cy={pos.y} r={28}
                fill={isDealer?"rgba(199,165,106,0.18)":isOver?"rgba(255,255,255,0.08)":DS.color.card}
                stroke={isDealer?DS.color.gold:isOver?meta.color:DS.color.border}
                strokeWidth={isDealer?1.5:1}
                opacity={isDragging?0.3:1}
              />
              {/* Dealer indicator dot */}
              {isDealer && <circle cx={pos.x} cy={pos.y-23} r={4} fill={DS.color.gold}/>}
              {/* Team color bar — thin arc at top of circle as team indicator */}
              <path
                d={`M ${pos.x-14} ${pos.y-26} A 28 28 0 0 1 ${pos.x+14} ${pos.y-26}`}
                stroke={meta.color} strokeWidth="2.5" fill="none"
                opacity={isDragging?0.2:0.8}
              />
              {/* Player name — two line approach */}
              {(() => {
                const { line1, line2 } = getSeatLines(playerIdx);
                const fs1 = getLine1FontSize(line1);
                const nameColor = isDragging ? DS.color.textMuted : isDealer ? DS.color.gold : DS.color.text;
                // Vertical positioning depends on whether we have 2 lines + team name + dealer
                const hasTeam = teams && teamIdx >= 0;
                const hasDealer = isDealer;
                // Calculate y positions to keep everything centered
                const totalLines = (line2 ? 2 : 1) + (hasTeam ? 1 : 0) + (hasDealer ? 1 : 0);
                const lineH = 10;
                const blockH = totalLines * lineH;
                let y = pos.y - blockH / 2 + 7;
                return (
                  <>
                    <text x={pos.x} y={y} textAnchor="middle"
                      fontFamily={DS.font.sans} fontSize={fs1}
                      fontWeight="500" fill={nameColor}>
                      {line1}
                    </text>
                    {line2 && (
                      <text x={pos.x} y={y + lineH} textAnchor="middle"
                        fontFamily={DS.font.sans} fontSize="8"
                        fontWeight="400" fill={nameColor} opacity="0.85">
                        {line2}
                      </text>
                    )}
                    {hasTeam && (
                      <text x={pos.x} y={y + (line2 ? lineH*2 : lineH)} textAnchor="middle"
                        fontFamily={DS.font.sans} fontSize="7"
                        fill={meta.color} letterSpacing="0.3" opacity="0.9">
                        {(teams[Math.max(0,teamIdx)]?.name||"").length > 10
                          ? (teams[Math.max(0,teamIdx)]?.name||"").substring(0,9)+"…"
                          : (teams[Math.max(0,teamIdx)]?.name||"")}
                      </text>
                    )}
                    {hasDealer && (
                      <text x={pos.x} y={y + (line2 ? lineH*2 : lineH) + (hasTeam ? lineH : 0)} textAnchor="middle"
                        fontFamily={DS.font.sans} fontSize="7"
                        fill={DS.color.gold} letterSpacing="0.5">DEALS</text>
                    )}
                  </>
                );
              })()}
            </g>
          );
        })}
      </svg>

      <UI size={11} color={DS.color.textMuted} style={{textAlign:"center",marginTop:6}}>
        Drag to swap seats · Tap to set first dealer
      </UI>

      {error && (
        <div style={{marginTop:10,padding:"8px 16px",border:`1px solid ${DS.color.negative}`,background:"rgba(158,122,122,0.08)",textAlign:"center"}}>
          <span style={{fontFamily:DS.font.sans,fontSize:11,letterSpacing:"0.08em",color:DS.color.negative}}>{error}</span>
        </div>
      )}
    </div>
  );
}

// ─── HOME ─────────────────────────────────────────────────────────────────────
function HomeScreen({onNewGame,onContinue,game,finished,pwa,canUpdate,record}){
  const active=game&&!finished,round=game?.rounds[game.currentRound-1];
  const stage=round?.phase==="bidding"?"Bidding":round?.phase==="tricks"?"Recording tricks":"Round results";
  return <main className="app-scroll native-home">
    <header className="home-brand">
      <img src="/icon.svg" width="96" height="96" alt=""/>
      <h1 className="wordmark"><span>THE</span><strong>DEUCE</strong></h1>
      <div className="home-sigils" aria-hidden="true">{Object.keys(SUIT_INFO).map(which=><Sigil key={which} which={which} size={21}/>)}</div>
    </header>
    <section className="home-actions" aria-label="Play">
      {active?<><div className="resume-meta"><span className="live-dot"/> GAME IN PROGRESS</div><h2>Back to the table.</h2><p>{game.players.length} players · Round {game.currentRound} of 13 · {stage}</p><button type="button" className="native-primary" onClick={onContinue} disabled={pwa.updating}><AppIcon name="play" size={18}/> Resume game <AppIcon name="arrow" size={17}/></button><button type="button" className="native-secondary" onClick={onNewGame} disabled={pwa.updating}><AppIcon name="plus" size={18}/> New game</button></>:<><h2>Ready to play?</h2><p>Start a game with 2, 3, 4, 6 or 8 players.</p><button type="button" className="native-primary" onClick={onNewGame} disabled={pwa.updating}><AppIcon name="plus" size={19}/> New game <AppIcon name="arrow" size={17}/></button>{game&&<button type="button" className="native-secondary" onClick={onContinue} disabled={pwa.updating}>View last results <AppIcon name="arrow" size={17}/></button>}</>}
    </section>
    <section className="home-metrics" aria-label="Your record"><div><span>Games played</span><strong>{record.games.length}</strong></div><div><span>Players</span><strong>{record.profiles.length}</strong></div></section>
    <AppUtilities pwa={pwa} canUpdate={canUpdate}/>
  </main>;
}

// ─── SETUP ────────────────────────────────────────────────────────────────────
function SetupScreen({onStart,onBack,profiles=[]}){
  // Step 0: choose player count
  const [step,setStep]=useState("count");
  const [returningOpen,setReturningOpen]=useState(false);
  const [playerCount,setPlayerCount]=useState(4);
  const [sixStructure,setSixStructure]=useState("3teams"); // "3teams"|"2teams"
  const config=getVariantConfig(playerCount,sixStructure);

  // Step 1: player names
  const [names,setNames]=useState(Array(8).fill(""));
  const [errors,setErrors]=useState(Array(8).fill(""));

  // Step 2: teams (for team-based variants)
  // assignment: array of teams, each team is array of player index strings
  const buildDefaultAssignment=(cfg)=>{
    const pCount=cfg.playerCount, tCount=cfg.teamCount, tSize=cfg.teamSize;
    return Array.from({length:tCount},(_,ti)=>
      Array.from({length:tSize},(_,si)=>String(ti*tSize+si))
    );
  };
  const [assignment,setAssignment]=useState(()=>buildDefaultAssignment(getVariantConfig(4)));
  const [teamNames,setTeamNames]=useState(["The First","The Second","The Third"]);
  const [dragOverSlot,setDragOverSlot]=useState(null);
  const [dragging,setDragging]=useState(null);
  const [touchDragPos,setTouchDragPos]=useState(null);
  const slotRefs=useRef({});
  const teamRefs=useRef([]);
  // Refs for synchronous reads during touch (state updates are async — refs are not)
  const draggingRef=useRef(null);
  const dragOverSlotRef=useRef(null);

  // Step 3: seating
  // seats: array of playerIdx strings in clockwise seat order
  const buildDefaultSeats=(cfg,asgn)=>{
    if(cfg.individual) return Array.from({length:cfg.playerCount},(_,i)=>String(i));
    // Interleave teams: T0P0, T1P0, T0P1, T1P1, ... for 2 teams
    // For 3 teams: T0P0, T1P0, T2P0, T0P1, T1P1, T2P1
    const seats=[];
    const maxPerTeam=Math.max(...asgn.map(t=>t.length));
    for(let si=0;si<maxPerTeam;si++){
      for(let ti=0;ti<asgn.length;ti++){
        if(asgn[ti][si]!==undefined&&asgn[ti][si]!==null) seats.push(asgn[ti][si]);
      }
    }
    return seats;
  };
  const [seats,setSeats]=useState(()=>buildDefaultSeats(getVariantConfig(4),buildDefaultAssignment(getVariantConfig(4))));
  const [dealerSeatIdx,setDealerSeatIdx]=useState(0);

  const activeNames=names.slice(0,config.playerCount);

  // Reset assignment/seats when player count changes
  const applyCount=(count,structure)=>{
    const cfg=getVariantConfig(count,structure);
    const asgn=buildDefaultAssignment(cfg);
    setAssignment(asgn);
    const defaultSeats=buildDefaultSeats(cfg,asgn);
    setSeats(defaultSeats);
    setDealerSeatIdx(0);
    setSeatingError(null);
  };


  // ── Find slot in assignment grid ──────────────────────────────────────────
  const findSlot=(playerIdx)=>{
    for(let ti=0;ti<assignment.length;ti++){
      for(let si=0;si<assignment[ti].length;si++){
        if(assignment[ti][si]===playerIdx) return {ti,si};
      }
    }
    return null;
  };

  // ── Drop player into exact slot ───────────────────────────────────────────
  const dropIntoSlot=(playerIdx,targetTi,targetSi)=>{
    const src=findSlot(playerIdx); if(!src) return;
    if(src.ti===targetTi&&src.si===targetSi) return;
    const asgn=assignment.map(t=>[...t]);
    const occupant=asgn[targetTi][targetSi];
    asgn[targetTi][targetSi]=playerIdx;
    asgn[src.ti][src.si]=occupant!==undefined?occupant:null;
    setAssignment(asgn);
    // Rebuild seats from new assignment — always produces a valid interleaved order
    const rebuiltSeats = buildDefaultSeats(config,asgn);
    setSeats(rebuiltSeats);
  };

  const swapPlayer=(playerIdx)=>{
    const src=findSlot(playerIdx); if(!src) return;
    const toTeam=(src.ti+1)%assignment.length;
    const emptySlot=assignment[toTeam].indexOf(null);
    const targetSlot=emptySlot!==-1?emptySlot:0;
    dropIntoSlot(playerIdx,toTeam,targetSlot);
  };

  // Drag handlers
  const onDragStart=(e,playerIdx)=>{
    draggingRef.current=playerIdx;
    setDragging(playerIdx);
    e.dataTransfer.effectAllowed="move";
    e.dataTransfer.setData("text/plain",playerIdx);
  };
  const onDragEnd=()=>{draggingRef.current=null;setDragging(null);dragOverSlotRef.current=null;setDragOverSlot(null);};
  const onDragOverSlot=(e,ti,si)=>{
    e.preventDefault();e.stopPropagation();
    dragOverSlotRef.current={ti,si};
    setDragOverSlot({ti,si});
  };
  const onDropSlot=(e,ti,si)=>{
    e.preventDefault();e.stopPropagation();
    // Read from ref first (synchronous), fall back to dataTransfer, then state
    const idx=draggingRef.current||e.dataTransfer.getData("text/plain")||dragging;
    if(!idx)return;
    dropIntoSlot(idx,ti,si);
    draggingRef.current=null;dragOverSlotRef.current=null;
    setDragging(null);setDragOverSlot(null);
  };
  const onDragOverTeam=(e,ti)=>{if(!dragOverSlotRef.current)e.preventDefault();};
  const onDropTeam=(e,ti)=>{
    e.preventDefault();
    const idx=draggingRef.current||e.dataTransfer.getData("text/plain")||dragging;
    if(!idx)return;
    const src=findSlot(idx);if(!src)return;
    const openSlot=assignment[ti].indexOf(null);
    if(openSlot!==-1)dropIntoSlot(idx,ti,openSlot);
    draggingRef.current=null;dragOverSlotRef.current=null;
    setDragging(null);setDragOverSlot(null);
  };
  const onTouchStart=(e,playerIdx)=>{
    // Write to ref immediately — synchronous, never stale
    draggingRef.current=playerIdx;
    setDragging(playerIdx);
    const t=e.touches[0];
    setTouchDragPos({x:t.clientX,y:t.clientY});
  };
  const onTouchMove=(e)=>{
    if(!draggingRef.current)return;
    const t=e.touches[0];
    setTouchDragPos({x:t.clientX,y:t.clientY});
    let found=null;
    Object.entries(slotRefs.current).forEach(([key,el])=>{
      if(!el)return;
      const rect=el.getBoundingClientRect();
      if(t.clientX>=rect.left&&t.clientX<=rect.right&&t.clientY>=rect.top&&t.clientY<=rect.bottom){
        const [ti,si]=key.split('-').map(Number);found={ti,si};
      }
    });
    // Write to ref immediately so onTouchEnd always gets the latest value
    dragOverSlotRef.current=found;
    setDragOverSlot(found);
  };
  const onTouchEnd=()=>{
    // Read from refs — always the current value, never one render behind
    const currentDragging=draggingRef.current;
    const currentTarget=dragOverSlotRef.current;
    if(currentDragging&&currentTarget){
      dropIntoSlot(currentDragging,currentTarget.ti,currentTarget.si);
    }
    draggingRef.current=null;dragOverSlotRef.current=null;
    setDragging(null);setDragOverSlot(null);setTouchDragPos(null);
  };

  const randomize=()=>{
    const idxs=Array.from({length:config.playerCount},(_,i)=>String(i));
    for(let i=idxs.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[idxs[i],idxs[j]]=[idxs[j],idxs[i]];}
    const asgn=Array.from({length:config.teamCount},(_,ti)=>idxs.slice(ti*config.teamSize,(ti+1)*config.teamSize));
    setAssignment(asgn);
    setSeats(buildDefaultSeats(config,asgn));
  };

  // Build teams with slotIndices for seating chart — always fresh via useMemo
  const teamsWithSlots = useMemo(()=>assignment.map((slots,ti)=>({
    id:`t${ti}`, name:teamNames[ti]||"",
    slotIndices:slots.filter(Boolean).map(Number),
  })),[assignment, teamNames]);

  const [seatingError,setSeatingError]=useState(null);
  const swapSeats=(a,b)=>{
    const proposed=proposedSeatSwap(seats,config.individual?null:teamsWithSlots,a,b);
    if(proposed){setSeats(proposed);setSeatingError(null);}
    else setSeatingError("Seating must keep teammates correctly spaced.");
  };

  // Validation
  const validateNames=()=>{
    const errs=Array(8).fill("");let ok=true;const seen=[];
    for(let i=0;i<config.playerCount;i++){
      const n=names[i].trim();
      if(!n){errs[i]="Required";ok=false;}
      else if(seen.includes(n.toLowerCase())){errs[i]="Already used";ok=false;}
      else seen.push(n.toLowerCase());
    }
    setErrors(errs);return ok;
  };

  const allAssigned=()=>assignment.length===config.teamCount&&assignment.every(t=>t.length===config.teamSize&&t.every(x=>typeof x==="string"))&&new Set(assignment.flat()).size===config.playerCount;

  // Final start
  const handleStart=()=>{
    if(!allAssigned()||!isValidSeating(seats,config.individual?null:teamsWithSlots)){setSeatingError("Check all players and seating before beginning.");return;}
    const players=activeNames.map((n,i)=>{
      const teamIdx=assignment.findIndex(t=>t.includes(String(i)));
      return {id:`p${i}`,name:n.trim(),teamId:`t${teamIdx}`};
    });
    const gameTeams=assignment.map((slots,ti)=>({
      id:`t${ti}`,
      name:config.individual?players[parseInt(slots[0])].name:(teamNames[ti]?.trim()||`Team ${["Alpha","Bravo","Charlie"][ti]||ti+1}`),
      playerIds:slots.filter(Boolean).map(i=>players[parseInt(i)].id),
    }));
    // Build team slotIndices for seating chart reference
    const seatOrder=seats.map(idx=>players[parseInt(idx)].id);
    onStart(players,gameTeams,seatOrder,dealerSeatIdx,config);
  };

  const inputStyle=err=>({width:"100%",background:"transparent",borderTop:"none",borderLeft:"none",borderRight:"none",borderBottom:`1px solid ${err?DS.color.negative:DS.color.border}`,color:DS.color.text,fontFamily:DS.font.sans,fontSize:17,fontWeight:300,padding:"12px 0",outline:"none",letterSpacing:"0.02em",boxSizing:"border-box"});

  const NUMERALS_ALL=["I","II","III","IV","V","VI","VII","VIII"];
  const steps=config.individual?["count","players","seating"]:["count","players","teams","seating"];
  const stepIdx=steps.indexOf(step);

  const backAction=()=>{
    const i=steps.indexOf(step);
    if(i>0)setStep(steps[i-1]);
    else onBack();
  };


  return (
    <div className="app-panel compact-setup" onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
      {dragging&&touchDragPos&&(
        <div style={{position:"fixed",left:touchDragPos.x-60,top:touchDragPos.y-22,background:DS.color.gold,color:DS.color.bg,fontFamily:DS.font.sans,fontSize:13,fontWeight:500,padding:"8px 16px",pointerEvents:"none",zIndex:999,letterSpacing:"0.05em",opacity:0.92,boxShadow:"0 4px 20px rgba(0,0,0,0.5)"}}>
          {names[parseInt(dragging)]}
        </div>
      )}

      {/* Nav */}
      <div className="setup-nav" style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:28}}>
        <button onClick={backAction} style={{background:"none",border:"none",color:DS.color.textMuted,fontFamily:DS.font.sans,fontSize:10,letterSpacing:"0.15em",textTransform:"uppercase",cursor:"pointer",padding:0}}>← Back</button>
        <div style={{display:"flex",gap:6,alignItems:"center"}}>
          {steps.map((s,i)=>(
            <div key={s} style={{display:"flex",alignItems:"center",gap:6}}>
              <div style={{width:6,height:6,borderRadius:"50%",background:i<stepIdx?DS.color.positive:i===stepIdx?DS.color.gold:DS.color.border,transition:`background ${DS.motion.normal}`}}/>
              {i<steps.length-1&&<div style={{width:16,height:1,background:i<stepIdx?DS.color.positive:DS.color.border}}/>}
            </div>
          ))}
        </div>
      </div>

      <div className="app-scroll setup-body" key={step}>
      {/* ── STEP 0: Choose player count ── */}
      {step==="count"&&(
        <FadeIn>
          <Display size={28} weight={400} style={{marginBottom:6}}>Variant</Display>
          <UI color={DS.color.textMuted} style={{marginBottom:32}}>How many players are at the table?</UI>
          <div className="variant-grid">
            {[2,3,4,6,8].map(n=>{
              const cfg=getVariantConfig(n);
              const isSelected=playerCount===n;
              const desc={2:"Head-to-head",3:"Individual",4:"2 teams of 2",6:"2 or 3 teams",8:"2 teams of 4"}[n];
              return (
                <button type="button" aria-pressed={isSelected} className="variant-panel compact-variant" key={n} onClick={()=>{setPlayerCount(n);applyCount(n,sixStructure);}}
                  style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"16px 20px",cursor:"pointer",border:`1px solid ${isSelected?DS.color.gold:DS.color.border}`,background:isSelected?"rgba(199,165,106,0.06)":"transparent",transition:`all ${DS.motion.normal}`}}>
                  <div style={{display:"flex",alignItems:"center",gap:14}}>
                    <div style={{width:18,height:18,borderRadius:"50%",border:`1px solid ${isSelected?DS.color.gold:DS.color.border}`,background:isSelected?DS.color.gold:"transparent",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
                      {isSelected&&<div style={{width:6,height:6,borderRadius:"50%",background:DS.color.bg}}/>}
                    </div>
                    <div>
                      <div style={{fontFamily:DS.font.sans,fontSize:16,fontWeight:400,color:isSelected?DS.color.text:DS.color.textSecondary}}>{n} Players</div>
                      <div style={{fontFamily:DS.font.sans,fontSize:11,color:DS.color.textMuted,marginTop:2}}>{desc}</div>
                    </div>
                  </div>
                  </button>
              );
            })}
          </div>
          {playerCount===6&&(
            <div style={{marginBottom:24}}>
              <EyeBrow style={{marginBottom:12}}>6-Player Structure</EyeBrow>
              <div style={{display:"flex",gap:10}}>
                {[["3teams","3 Partnerships of 2"],["2teams","2 Partnerships of 3"]].map(([val,label])=>(
                  <div key={val} onClick={()=>{setSixStructure(val);applyCount(6,val);}}
                    style={{flex:1,padding:"12px 14px",cursor:"pointer",textAlign:"center",border:`1px solid ${sixStructure===val?DS.color.gold:DS.color.border}`,background:sixStructure===val?"rgba(199,165,106,0.06)":"transparent",transition:`all ${DS.motion.normal}`}}>
                    <div style={{fontFamily:DS.font.sans,fontSize:12,color:sixStructure===val?DS.color.gold:DS.color.textSecondary}}>{label}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </FadeIn>
      )}

      {/* ── STEP 1: Player names ── */}
      {step==="players"&&(
        <FadeIn>
          <Display size={28} weight={400} style={{marginBottom:6}}>Players</Display>
          <UI color={DS.color.textMuted} style={{marginBottom:36}}>Enter names or choose returning players.</UI>
          {!!profiles.length&&<><button type="button" className="native-secondary roster-trigger" onClick={()=>setReturningOpen(true)}>Returning players · {profiles.length} <AppIcon name="arrow" size={16}/></button><Sheet visible={returningOpen} onClose={()=>setReturningOpen(false)} title="Returning players"><p className="roster-hint">Tap a name to fill the next empty seat.</p><div className="returning-grid">{profiles.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(p=>{const already=activeNames.some(n=>normalizeName(n)===normalizeName(p.name));return <button key={p.id} type="button" disabled={already||activeNames.every(n=>n.trim())} onClick={()=>{const i=activeNames.findIndex(n=>!n.trim());if(i<0)return;setNames(old=>old.map((n,j)=>j===i?p.name:n));setErrors(old=>old.map((n,j)=>j===i?"":n));}}>{already?"✓ ":"+ "}{p.name}</button>})}</div><Btn label="Done" onClick={()=>setReturningOpen(false)}/></Sheet></>}
           <div className="player-inputs">
            {activeNames.map((n,i)=>(
              <div key={i}>
                <EyeBrow style={{marginBottom:8}}>Player {NUMERALS_ALL[i]}</EyeBrow>
                <input value={n} onChange={e=>{const u=[...names];u[i]=e.target.value;setNames(u);const er=[...errors];er[i]="";setErrors(er);}} placeholder="Enter name" maxLength={500} style={inputStyle(!!errors[i])}/>
                {errors[i]&&<div style={{fontFamily:DS.font.sans,fontSize:10,color:DS.color.negative,letterSpacing:"0.05em",marginTop:6}}>{errors[i]}</div>}
              </div>
            ))}
          </div>

        </FadeIn>
      )}

      {/* ── STEP 2: Teams (team-based variants only) ── */}
      {step==="teams"&&!config.individual&&(
        <FadeIn>
          <Display size={28} weight={400} style={{marginBottom:6}}>Partnerships</Display>
          <UI color={DS.color.textMuted} style={{marginBottom:8}}>Drag players between partnerships, or tap to move.</UI>
          <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:20}}>
            <button onClick={randomize} style={{background:"none",border:`1px solid ${DS.color.border}`,color:DS.color.textMuted,fontFamily:DS.font.sans,fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase",cursor:"pointer",padding:"5px 12px",borderRadius:999}}>Randomize</button>
          </div>
          <div className="partnership-list">
            {assignment.map((slots,ti)=>{
              const meta=TEAM_COLORS[ti%TEAM_COLORS.length];
              return (
                <div className="partnership-panel" key={ti} ref={el=>teamRefs.current[ti]=el}
                  onDragOver={e=>onDragOverTeam(e,ti)} onDrop={e=>onDropTeam(e,ti)}
                  style={{background:DS.color.card,border:`1px solid ${DS.color.border}`,borderTop:`2px solid ${meta.color}`}}>
                  {/* Team name */}
                  <div style={{padding:"10px 16px",borderBottom:`1px solid ${DS.color.border}`,display:"flex",alignItems:"center",gap:10,background:"rgba(255,255,255,0.02)"}}>
                    <Sigil which={meta.sigil} size={13} color={meta.color}/>
                    <div style={{flex:1}}>
                      <div style={{fontFamily:DS.font.sans,fontSize:9,fontWeight:500,letterSpacing:"0.2em",textTransform:"uppercase",color:DS.color.textMuted,marginBottom:3}}>Team Name — Tap to Edit</div>
                      <input value={teamNames[ti]||""} onChange={e=>{const u=[...teamNames];u[ti]=e.target.value;setTeamNames(u);}} style={{background:"transparent",border:"none",outline:"none",fontFamily:DS.font.serif,fontSize:17,fontWeight:400,color:meta.color,letterSpacing:"0.03em",width:"100%",caretColor:DS.color.gold}}/>
                    </div>
                    <div style={{fontFamily:DS.font.sans,fontSize:10,color:DS.color.textMuted,border:`1px solid ${DS.color.border}`,padding:"3px 8px",borderRadius:4}}>Edit</div>
                  </div>
                  {/* Slots */}
                  {slots.map((playerIdx,si)=>{
                    const isSlotOver=dragOverSlot?.ti===ti&&dragOverSlot?.si===si;
                    const isDraggingThis=playerIdx&&dragging===playerIdx;
                    const isEmpty=!playerIdx;
                    return (
                      <div key={si} ref={el=>slotRefs.current[`${ti}-${si}`]=el}
                        onDragOver={e=>onDragOverSlot(e,ti,si)} onDrop={e=>onDropSlot(e,ti,si)}
                        style={{borderBottom:si<slots.length-1?`1px solid ${DS.color.borderSubtle}`:"none",background:isSlotOver?`${meta.color}12`:"transparent",transition:`background ${DS.motion.fast}`,minHeight:50}}>
                        {isEmpty?(
                          <div style={{padding:"14px 16px",fontFamily:DS.font.sans,fontSize:12,color:isSlotOver?meta.color:DS.color.textMuted,textAlign:"center",transition:`color ${DS.motion.fast}`}}>
                            {isSlotOver?"↓ Drop here":`Slot ${si+1} — drag or tap a player`}
                          </div>
                        ):(
                          <div draggable onDragStart={e=>onDragStart(e,playerIdx)} onDragEnd={onDragEnd} onTouchStart={e=>onTouchStart(e,playerIdx)}
                            onClick={()=>!dragging&&swapPlayer(playerIdx)}
                            style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"12px 16px",cursor:"grab",opacity:isDraggingThis?0.3:1,transition:`opacity ${DS.motion.fast}`,userSelect:"none",WebkitUserSelect:"none"}}>
                            <div style={{display:"flex",alignItems:"center",gap:10}}>
                              <div style={{display:"flex",flexDirection:"column",gap:3,opacity:0.3}}>
                                <div style={{width:12,height:1,background:DS.color.textSecondary}}/><div style={{width:12,height:1,background:DS.color.textSecondary}}/><div style={{width:12,height:1,background:DS.color.textSecondary}}/>
                              </div>
                              <span style={{fontFamily:DS.font.sans,fontSize:14,color:isSlotOver?meta.color:DS.color.text}}>{names[parseInt(playerIdx)]}</span>
                            </div>
                            <span style={{fontFamily:DS.font.sans,fontSize:10,letterSpacing:"0.12em",textTransform:"uppercase",color:DS.color.textMuted}}>{isDraggingThis?"moving…":"drag or tap"}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

        </FadeIn>
      )}

      {/* ── STEP 3: Seating & Dealer ── */}
      {step==="seating"&&(
        <FadeIn>
          <Display size={28} weight={400} style={{marginBottom:6}}>Seating & Dealer</Display>
          <UI color={DS.color.textMuted} style={{marginBottom:24}}>
            Drag seats to match your table. Tap any seat to mark them as first dealer. {config.teamSize===2?"Partners move together when needed to stay opposite.":!config.individual?"Keep teams alternating.":""}
          </UI>
          <SeatingChart
            playerCount={config.playerCount}
            seats={seats}
            teams={config.individual?null:teamsWithSlots}
            names={names}
            dealerSeatIdx={dealerSeatIdx}
            onSwapSeats={swapSeats}
            onSetDealer={setDealerSeatIdx}
          />
          {seatingError&&(
            <div style={{margin:"8px 0 0",padding:"8px 16px",border:`1px solid ${DS.color.negative}`,background:"rgba(158,122,122,0.08)",textAlign:"center"}}>
              <span style={{fontFamily:DS.font.sans,fontSize:11,letterSpacing:"0.08em",color:DS.color.negative}}>{seatingError}</span>
            </div>
          )}
          <div className="seat-dealer"><span className="micro-label">First dealer</span><strong>{names[Number(seats[dealerSeatIdx])]}</strong></div>
          <details className="seat-order-details">
            <summary>Clockwise seating order</summary>
            <div className="seat-order-grid">{seats.map((idx,i)=><button type="button" key={i} aria-pressed={i===dealerSeatIdx} onClick={()=>setDealerSeatIdx(i)}>{i+1}. {names[Number(idx)]}{i===dealerSeatIdx?" · Dealer":""}</button>)}</div>
          </details>
        </FadeIn>
      )}
      </div>
      <footer className="compact-footer setup-footer">
        {step==="count"&&<Btn label="Enter Players →" onClick={()=>setStep("players")}/>}
        {step==="players"&&<Btn label={config.individual?"Choose Seating →":"Assign Partnerships →"} onClick={()=>{if(validateNames())setStep(config.individual?"seating":"teams");}}/>}
        {step==="teams"&&<Btn label="Choose Seating →" onClick={()=>{if(allAssigned())setStep("seating");}} disabled={!allAssigned()}/>}
        {step==="seating"&&<Btn label="Begin" onClick={handleStart}/>}
      </footer>
    </div>
  );
}

// ─── GAME SCREEN ──────────────────────────────────────────────────────────────
const NUMERALS=["I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII"];

function CompactCounter({value,max,onChange,onPick,label}){
  return <div className="compact-counter">
    <button type="button" disabled={value<=0} aria-label={"Decrease "+label} onClick={()=>onChange(value-1)}>−</button>
    <button type="button" className="counter-value" aria-label={"Choose "+label+", currently "+value} onClick={onPick}>{value}</button>
    <button type="button" disabled={value>=max} aria-label={"Increase "+label} onClick={()=>onChange(value+1)}>+</button>
  </div>;
}
const signedScore=n=>n>0?"+"+n:n<0?"−"+Math.abs(n):"0";

function GameScreen({gameState,onAction,onShowHistory,onAbandon,onRules}){
  const {players,teams,currentRound,rounds,seatOrder,initialSeatIdx,config}=gameState;
  const round=rounds[currentRound-1],phase=round.phase;
  const cards=cardsDealt(currentRound,config||getVariantConfig(4));
  const dealer=getDealerForRound(seatOrder,players,initialSeatIdx,currentRound);
  const bidders=clockwiseBidders(seatOrder,dealer.id,players);
  const bids=Object.fromEntries(players.map(p=>[p.id,round.bids[p.id]??0]));
  const tricks=Object.fromEntries(teams.map(t=>[t.id,round.actualTricks?.[t.id]??0]));
  const contracts=Object.fromEntries(teams.map(t=>[t.id,t.playerIds.reduce((s,id)=>s+bids[id],0)]));
  const leader=firstLeader(bidders,bids),highest=leader?bids[leader.id]:0;
  const tied=bidders.filter(p=>bids[p.id]===highest).length>1;
  const total=Object.values(tricks).reduce((a,b)=>a+b,0),valid=total===cards;
  const [showUndo,setShowUndo]=useState(false),[showAbandon,setShowAbandon]=useState(false),[picker,setPicker]=useState(null);
  const bodyRef=useRef(null);
  useEffect(()=>{if(bodyRef.current)bodyRef.current.scrollTop=0;setPicker(null);},[currentRound,phase]);
  const trump=SUITS.find(s=>s.id===round.trumpSuit);
  const metaFor=tid=>TEAM_COLORS[Math.max(0,teams.findIndex(t=>t.id===tid))%TEAM_COLORS.length];
  const running=tid=>phase==="complete"?(round.runningTotals?.[tid]??0):(rounds[currentRound-2]?.runningTotals?.[tid]??0);
  const enter=(kind,id,value)=>onAction({type:kind==="bid"?"draftBid":teams.length===2?"draftTrickPair":"draftTrick",id,value});
  const counter=(kind,id,value,name)=><CompactCounter value={value} max={cards} label={name} onChange={v=>enter(kind,id,v)} onPick={()=>setPicker({kind,id,name})}/>;
  return <div className="app-panel compact-game">
    <header className="compact-header">
      <div className="compact-top">
        <div><span className="micro-label">Round</span><div className="round-number">{NUMERALS[currentRound-1]} <small>/ XIII</small></div></div>
        <div className="round-dealer"><span className="micro-label">Dealer</span><strong>{dealer.name}</strong></div>
      </div>
      <div className="compact-progress" aria-label={"Round "+currentRound+" of 13"}>{NUMERALS.map((_,i)=><span key={i} className={i<currentRound?"done":""}/>)}</div>
      <div className="score-strip" style={{gridTemplateColumns:"repeat("+teams.length+", minmax(0, 1fr))"}}>
        {teams.map(t=>{const m=metaFor(t.id);return <div className="score-tile" key={t.id} style={{borderTopColor:m.color}}>
          <div className="score-name" style={{color:m.color}}><Sigil which={m.sigil} size={14} color={m.color}/><span>{t.name}</span></div>
          <div className="score-total">{running(t.id)}</div><div className="score-contract">Contract <b>{contracts[t.id]}</b></div>
        </div>})}
      </div>
      <div className="phase-heading"><strong>{phase==="bidding"?"Declare bids":phase==="tricks"?"Record tricks":"Round results"}</strong><span>{cards} {cards===1?"card":"cards"}{cards<currentRound?" · capped":""}</span></div>
      {trump&&<div className="trump-line"><Sigil which={trump.sigil} size={14} color={trump.ink}/><span>Trump: {trump.label}</span></div>}
    </header>
    <main ref={bodyRef} className="app-scroll compact-body">
      {phase==="bidding"&&<>
        <div className="task-hint">Clockwise bidding · tap a number to choose</div>
        <div className="bid-list">
          {bidders.map((p,i)=>{const m=metaFor(p.teamId);return <div key={p.id} className="bid-row" style={{borderLeftColor:m.color}}>
            <span className="bid-order">{i+1}</span><div className="bid-person"><strong>{p.name}</strong><small style={{color:m.color}}>{teams.find(t=>t.id===p.teamId)?.name}</small></div>
            {counter("bid",p.id,bids[p.id],p.name+"'s bid")}
          </div>})}
        </div>
      </>}
      {phase==="tricks"&&<>
        <div className="leader-panel"><span className="micro-label">First to lead</span><strong>{leader?.name}</strong><small>{highest} {highest===1?"trick":"tricks"} bid{tied?" · first in bidding order among tied bids":""}</small></div>
        <div className="task-hint">{teams.length===2?"Enter either side — the other is calculated automatically.":"Enter tricks won by each side."}</div>
        <div className="bid-list">
          {teams.map(t=>{const m=metaFor(t.id);return <div key={t.id} className="bid-row trick-row" style={{borderLeftColor:m.color}}><div className="bid-person"><strong style={{color:m.color}}>{t.name}</strong><small>Contract {contracts[t.id]}</small></div>{counter("trick",t.id,tricks[t.id],t.name+" tricks")}</div>})}
        </div>
        {teams.length===2&&!valid&&<div className="task-hint">Tap either number to record the actual result, including zero.</div>}
        <div className={"trick-check "+(valid?"valid":total>cards?"invalid":"")} role="status"><span>{total} / {cards} tricks recorded</span><strong>{valid?"Ready":total>cards?"Too many":(cards-total)+" remaining"}</strong><div className="trick-meter"><i style={{width:Math.min(100,total/cards*100)+"%"}}/></div></div>
      </>}
      {phase==="complete"&&<div className="result-list">
        {teams.map(t=>{const m=metaFor(t.id),score=round.scores?.[t.id]??calcRoundScore(contracts[t.id],tricks[t.id]),met=tricks[t.id]>=contracts[t.id];return <div className="round-result" key={t.id} style={{borderLeftColor:m.color}}>
          <div className="result-top"><strong style={{color:m.color}}>{t.name}</strong><b className={met?"positive":"negative"}>{signedScore(score)}</b></div>
          <div className="result-detail"><span>Bid {contracts[t.id]} · Won {tricks[t.id]}</span><span className={met?"positive":"negative"}>{met?"Contract fulfilled":"Contract missed"}</span></div>
        </div>})}
      </div>}
    </main>
    <footer className="compact-footer">
      {phase==="bidding"&&<Btn label="Commit Bids" onClick={()=>onAction({type:"lockBids"})}/>}
      {phase==="tricks"&&<Btn label="Confirm Round" onClick={()=>onAction({type:"completeRound"})} disabled={!valid}/>}
      {phase==="complete"&&<Btn label={currentRound===13?"Final Results":"Next Round · "+NUMERALS[currentRound]} onClick={()=>onAction({type:"nextRound"})}/>}
      <nav className="game-nav" aria-label="Game actions">
        <button type="button" onClick={()=>setShowAbandon(true)}>Exit</button>
        {currentRound>1&&phase==="bidding"&&<button type="button" onClick={()=>setShowUndo(true)}>Undo</button>}
        {phase==="tricks"&&<button type="button" onClick={()=>onAction({type:"editBids"})}>Edit bids</button>}
        <button type="button" onClick={onRules}>Rules</button>
        <button type="button" onClick={onShowHistory}>History</button>
      </nav>
    </footer>
    <Sheet visible={!!picker} onClose={()=>setPicker(null)} title={picker?.name||"Choose number"}>
      <div className="number-grid">{Array.from({length:cards+1},(_,n)=><button key={n} type="button" className={(picker?.kind==="bid"?bids[picker?.id]:tricks[picker?.id])===n?"selected":""} onClick={()=>{if(picker)enter(picker.kind,picker.id,n);setPicker(null);}}>{n}</button>)}</div>
      <Btn label="Cancel" variant="ghost" onClick={()=>setPicker(null)}/>
    </Sheet>
    <Sheet visible={showUndo} onClose={()=>setShowUndo(false)} title="Undo Round">
      <UI style={{marginBottom:24}}>The previous round's scores and current draft will be erased. Use History to correct scores without restarting.</UI>
      <Btn label="Confirm" onClick={()=>{setShowUndo(false);onAction({type:"undo"});}}/><Btn label="Cancel" variant="ghost" onClick={()=>setShowUndo(false)}/>
    </Sheet>
    <Sheet visible={showAbandon} onClose={()=>setShowAbandon(false)} title="Exit Game">
      <UI style={{marginBottom:24}}>Your entered bids and tricks are retained. Continue from the home screen.</UI>
      <Btn label="Save & Exit" variant="secondary" onClick={()=>{setShowAbandon(false);onAbandon();}}/><Btn label="Keep Playing" variant="ghost" onClick={()=>setShowAbandon(false)}/>
    </Sheet>
  </div>;
}

// ─── HISTORY SCREEN ───────────────────────────────────────────────────────────
function HistoryScreen({gameState,onClose,onEdit}){
  const {rounds,teams,players,seatOrder,initialSeatIdx,config}=gameState;
  const done=[...rounds].filter(r=>r.phase==="complete").reverse();
  const [open,setOpen]=useState(null);
  return <div className="app-panel compact-history">
    <header className="history-header"><Display size={28} color={DS.color.goldLight}>History</Display><button type="button" onClick={onClose}>Close</button></header>
    <div className="app-scroll history-body">
      {!done.length&&<UI style={{padding:24,textAlign:"center"}}>No rounds completed yet.</UI>}
      {done.map(r=>{const expanded=open===r.roundNumber;const dealer=getDealerForRound(seatOrder,players,initialSeatIdx,r.roundNumber);return <article key={r.roundNumber} className="history-round">
        <button type="button" className="history-toggle" aria-expanded={expanded} onClick={()=>setOpen(expanded?null:r.roundNumber)}>
          <div className="history-title"><strong>Round {NUMERALS[r.roundNumber-1]}</strong><span>{cardsDealt(r.roundNumber,config)} cards</span><b>{expanded?"−":"+"}</b></div>
          <div className="history-scores" style={{gridTemplateColumns:"repeat("+teams.length+",minmax(0,1fr))"}}>{teams.map((t,i)=><div key={t.id}><small style={{color:TEAM_COLORS[i].color}}>{t.name}</small><strong className={(r.scores[t.id]??0)>=0?"positive":"negative"}>{signedScore(r.scores[t.id]??0)}</strong><span>Total {r.runningTotals[t.id]??0}</span></div>)}</div>
        </button>
        {expanded&&<div className="history-details"><UI size={12}>Dealer: {dealer.name}</UI>{teams.map(t=><div key={t.id} className="history-team-detail"><strong>{t.name}</strong><span>{t.playerIds.map(id=>(players.find(p=>p.id===id)?.name||id)+": "+(r.bids[id]??0)).join(" · ")}</span><span>Contract {r.teamBids[t.id]??0} · Won {r.actualTricks[t.id]??0}</span></div>)}<Btn label="Edit round" variant="secondary" onClick={()=>onEdit(r.roundNumber)}/></div>}
      </article>})}
    </div>
  </div>;
}

// ─── EDIT SHEET ───────────────────────────────────────────────────────────────
function EditSheet({visible,roundNumber,gameState,onSave,onClose}){
  const round=gameState?.rounds.find(r=>r.roundNumber===roundNumber);
  const [editBids,setEditBids]=useState({});
  const [editTricks,setEditTricks]=useState({});
  useEffect(()=>{
    if(!round||!gameState)return;
    const b={};gameState.players.forEach(p=>b[p.id]=round.bids?.[p.id]??0);setEditBids(b);
    const t={};gameState.teams.forEach(t2=>t[t2.id]=round.actualTricks?.[t2.id]??0);setEditTricks(t);
  },[roundNumber,visible]);
  if(!round||!gameState)return null;
  const cfg=gameState.config||getVariantConfig(4);
  const cards=cardsDealt(roundNumber,cfg);
  const total=Object.values(editTricks).reduce((a,b)=>a+b,0);
  const valid=total===cards;
  return (
    <Sheet visible={visible} onClose={onClose} title={`Edit Round ${NUMERALS[roundNumber-1]}`}>
      <UI color={DS.color.textMuted} style={{marginBottom:24}}>{cards} cards in play. Later rounds recalculate automatically.</UI>
      <EyeBrow style={{marginBottom:14}}>Bids</EyeBrow>
      <div style={{display:"flex",flexDirection:"column",gap:16,marginBottom:28}}>
        {gameState.players.map(p=>(<div key={p.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}><UI color={DS.color.text}>{p.name}</UI><Stepper value={editBids[p.id]??0} onChange={val=>setEditBids(prev=>({...prev,[p.id]:val}))} min={0} max={cards}/></div>))}
      </div>
      <EyeBrow style={{marginBottom:14}}>Tricks Won</EyeBrow>
      <div style={{display:"flex",flexDirection:"column",gap:16,marginBottom:16}}>
        {gameState.teams.map(t=>(<div key={t.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}><UI color={DS.color.text}>{t.name}</UI><Stepper value={editTricks[t.id]??0} onChange={val=>setEditTricks(prev=>({...prev,[t.id]:val}))} min={0} max={cards}/></div>))}
      </div>
      <PrecisionBar entered={total} required={cards}/>
      <div style={{display:"flex",gap:12,marginTop:16}}>
        <Btn label="Cancel" onClick={onClose} variant="ghost"/>
        <Btn label="Save" onClick={()=>valid&&onSave(roundNumber,editBids,editTricks)} disabled={!valid}/>
      </div>
    </Sheet>
  );
}

// ─── SUMMARY SCREEN ───────────────────────────────────────────────────────────
function SummaryScreen({gameState,onPlayAgain,onNewTeams,onHome,record,onRecord}){
  const {players,teams,rounds,config}=gameState;
  const {totals,sorted,winner,margin,trickMargin,tied}=getResults(gameState);
  const totalTricks=tid=>totalTricksFor(rounds,tid);

  return (
    <div className="app-scroll compact-summary">
      <FadeIn>
        <div className="ceremonial victory-panel" style={{textAlign:"center",marginBottom:28}}><div className="deco-corners" aria-hidden="true"/>
          <div style={{display:"flex",justifyContent:"center",gap:16,marginBottom:28}}>
            <Sigil which="I" size={18}/><Sigil which="II" size={18}/><Sigil which="III" size={18}/><Sigil which="IV" size={18}/>
          </div>
          {winner?(
            <>
              <EyeBrow color={DS.color.gold} style={{marginBottom:14,textAlign:"center"}}>The Title</EyeBrow>
              <Display size={42} color={DS.color.goldLight} weight={400} style={{letterSpacing:"0.035em",marginBottom:10,overflowWrap:"anywhere"}}>{winner.name}</Display>
              <UI size={12} color={DS.color.textMuted} style={{letterSpacing:"0.08em"}}>{margin>0?`Victory by ${margin} point${margin!==1?"s":""}`:`Scores tied · won by ${trickMargin} trick${trickMargin!==1?"s":""}`}</UI>
            </>
          ):(
            <>
              <EyeBrow color={DS.color.gold} style={{marginBottom:14,textAlign:"center"}}>Result</EyeBrow>
              <Display size={34} weight={400}>Equal Mastery</Display><UI style={{marginTop:8}}>{tied.map(t=>t.name).join(" · ")} — tied on points and tricks</UI>
            </>
          )}
        </div>
      </FadeIn>
      <FadeIn delay={200}>
        <div style={{display:"flex",gap:10,marginBottom:28,flexWrap:"wrap"}}>
          {sorted.map((t,ti)=>{
            const meta=TEAM_COLORS[teams.indexOf(t)%TEAM_COLORS.length];
            const score=totals[t.id]??0;const isW=winner?.id===t.id;
            return (
              <div key={t.id} style={{flex:"1 1 120px",background:DS.color.card,border:`1px solid ${isW?DS.color.gold:DS.color.border}`,borderTop:`2px solid ${isW?DS.color.gold:meta.color}`,padding:16,minWidth:0,overflowWrap:"anywhere"}}>
                {isW&&<EyeBrow color={DS.color.gold} style={{marginBottom:8}}>Title</EyeBrow>}
                <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:8}}>
                  <Sigil which={meta.sigil} size={13} color={meta.color}/><Display size={13} weight={400} color={meta.color}>{t.name}</Display>
                </div>
                {t.playerIds.map(pid=>{const p=players.find(pl=>pl.id===pid);return <UI key={pid} size={11} color={DS.color.textMuted}>{p?.name}</UI>;})}
                <Rule style={{margin:"12px 0"}}/>
                <EyeBrow style={{marginBottom:4}}>Score</EyeBrow>
                <span style={{fontFamily:DS.font.sans,fontSize:26,fontWeight:300,letterSpacing:"-0.03em",color:score>=0?DS.color.positive:DS.color.negative}}>{score<0?`−${Math.abs(score)}`:score}</span>
                <div style={{marginTop:10}}><EyeBrow style={{marginBottom:3}}>Tricks</EyeBrow><UI size={13} color={DS.color.textSecondary}>{totalTricks(t.id)}</UI></div>
              </div>
            );
          })}
        </div>
      </FadeIn>
      <FadeIn delay={160}>
        <div style={{display:"flex",flexDirection:"column",gap:10}}>
          <Btn label={config.individual?"Play Again — Same Players":"Play Again — Same Partnerships"} onClick={onPlayAgain}/>
          <Btn label={config.individual?"Play Again — New Players":"Play Again — New Partnerships"} onClick={onNewTeams} variant="secondary"/>
          <Btn label="Home" onClick={onHome} variant="ghost"/>
        </div>
      </FadeIn>
      <ShareRecap game={gameState} record={record}/>
      <PerformanceDetails game={gameState} record={record}/>
      <button type="button" className="record-action" onClick={onRecord}>View The Record</button>
      <details className="summary-details"><summary>Score by round · 13 rounds</summary>
        <div style={{background:DS.color.card,border:`1px solid ${DS.color.border}`,marginBottom:28}}>
          <div style={{display:"flex",padding:"8px 14px",borderBottom:`1px solid ${DS.color.border}`,overflowX:"auto"}}>
            <div style={{width:32,flexShrink:0}}/>
            {teams.map((t,ti)=>{const meta=TEAM_COLORS[ti%TEAM_COLORS.length];return(<div key={t.id} style={{flex:1,fontFamily:DS.font.sans,fontSize:9,letterSpacing:"0.12em",textTransform:"uppercase",color:meta.color,textAlign:"center",minWidth:50}}>{t.name.substring(0,8)}</div>);})}
          </div>
          {rounds.filter(r=>r.phase==="complete").map((r,i)=>(
            <div key={r.roundNumber} style={{display:"flex",padding:"5px 14px",borderBottom:i<12?`1px solid ${DS.color.borderSubtle}`:"none"}}>
              <div style={{width:32,fontFamily:DS.font.serif,fontSize:11,color:DS.color.textMuted,paddingTop:1,flexShrink:0}}>{NUMERALS[r.roundNumber-1]}</div>
              {teams.map(t=>{const score=r.scores?.[t.id]??0,total=r.runningTotals?.[t.id]??0;return(<div key={t.id} style={{flex:1,textAlign:"center",minWidth:50}}><div style={{fontFamily:DS.font.sans,fontSize:11,fontWeight:500,color:score>=0?DS.color.positive:DS.color.negative}}>{score>=0?`+${score}`:`−${Math.abs(score)}`}</div><div style={{fontFamily:DS.font.sans,fontSize:9,color:DS.color.textMuted}}>{total<0?`−${Math.abs(total)}`:total}</div></div>);})}
            </div>
          ))}
        </div>
      </details>

    </div>
  );
}

// ─── ROOT ─────────────────────────────────────────────────────────────────────
// Hydrate optional metadata without changing the established game schema.
function loadV24(){
  const active=loadGame(),stored=loadRecord({getItem:key=>localStorage.getItem(key)},migrateGame);
  if(stored.error||!active.game)return {...active,record:stored.record,recordError:stored.error};
  try{
    const identified=attachIdentity(stored.record,active.game);
    return {...active,game:identified.game,record:archiveGame(identified.record,identified.game),recordError:null};
  }catch(e){return {...active,record:stored.record,recordError:"Could not associate the current game with player records. Existing saves are intact. "+e.message};}
}
export default function TheDeuceApp(){
  const [loaded]=useState(loadV24);
  const [screen,setScreen]=useState(()=>launchView(loaded.game,isFinished(loaded.game),{getItem:key=>localStorage.getItem(key)})),[recordTab,setRecordTab]=useState("Overview");
  useEffect(()=>{try{localStorage.setItem(LAST_VIEW_KEY,screen);}catch{}},[screen]);
  const [gameState,setGameState]=useState(loaded.game);
  const gameRef=useRef(loaded.game);
  const [record,setRecord]=useState(loaded.record),recordRef=useRef(loaded.record);
  const [recordError,setRecordError]=useState(loaded.recordError);
  const recordBlocked=!!loaded.recordError;
  const [storageError,setStorageError]=useState(loaded.error);
  const [showHistory,setShowHistory]=useState(false);
  const [editingRound,setEditingRound]=useState(null);
  const [pendingGame,setPendingGame]=useState(null);
  const pwa=usePwa();
  const viewportInfo=useIosViewportDiagnostic();
  const [prefs,setPrefs]=useState(()=>readPrefs({getItem:key=>localStorage.getItem(key)}));
  const [guideMode,setGuideMode]=useState(null);
  const guideDialog=useRef(null);
  const guideReturn=useRef(null);
  const openGuide=(mode="full")=>{guideReturn.current=document.activeElement;setGuideMode(mode);};
  const closeGuide=()=>setGuideMode(null);
  useEffect(()=>{const d=guideDialog.current;if(guideMode&&d&&!d.open){d.showModal();}else if(!guideMode&&d?.open){d.close();guideReturn.current?.focus?.();}},[guideMode]);
  const changePrefs=next=>{try{localStorage.setItem(PREF_KEY,JSON.stringify(next));}catch{throw Error("Preferences could not be saved on this device.");}setPrefs(next);};
  const initialized=useRef(false);
  const persistRecord=next=>{
    if(recordBlocked)throw Error("The Record is unreadable. Export recovery data before attempting repairs.");
    try{localStorage.setItem(RECORD_KEY,JSON.stringify(next));}
    catch{throw Error("The Record could not be saved. Free browser storage or export a backup. Your previous data was not deleted.");}
    recordRef.current=next;setRecord(next);setRecordError(null);
  };
  useEffect(()=>{
    if(initialized.current)return;initialized.current=true;
    if(recordBlocked||!loaded.game)return;
    try{persistRecord(loaded.record);if(!saveGame(loaded.game))setStorageError("The active save could not be updated. Existing browser data was not deleted.");}
    catch(e){setRecordError(e.message);}
  },[]);
  const saveAndSet=next=>{
    const previous=gameRef.current;
    if(isFinished(next)&&!isFinished(previous))next={...next,completedAt:new Date().toISOString()};
    if(isFinished(next)&&!recordBlocked){
      try{const prepared=attachIdentity(recordRef.current,next);next=prepared.game;persistRecord(archiveGame(prepared.record,next));}
      catch(e){setRecordError(e.message);}
    }
    gameRef.current=next;setGameState(next);
    setStorageError(saveGame(next)?null:"Browser storage is unavailable. Your game is in memory only; do not close or refresh this page.");
  };
  const startGame=next=>{
    try{
      let base=recordRef.current;
      if(isFinished(gameRef.current)){const previous=attachIdentity(base,gameRef.current);base=archiveGame(previous.record,previous.game);}
      const players=next.players.map(p=>({...p,name:p.profileId?displayName(base,p.profileId,p.name):p.name}));
      const teams=next.config.individual?next.teams.map(t=>({...t,name:players.find(p=>p.id===t.playerIds[0]).name})):next.teams;
      const identified=attachIdentity(base,{...next,players,teams},{fresh:true});
      // Archive the last completed game before permitting replacement.
      persistRecord(identified.record);
      saveAndSet(identified.game);setPendingGame(null);setShowHistory(false);setEditingRound(null);setScreen("game");
    }catch(e){setRecordError(e.message);}
  };
  const requestStart=(players,teams,seatOrder,initialSeatIdx,config)=>{
    const next=initGame(players,teams,seatOrder,initialSeatIdx,config);
    if((gameRef.current&&!isFinished(gameRef.current))||(!gameRef.current&&loaded.error))setPendingGame(next);else startGame(next);
  };
  const handleAction=action=>{
    const current=gameRef.current;if(!current)return;
    if(action.type==="nextRound"&&isFinished(current)){setScreen("summary");return;}
    const next=applyGameAction(current,action);if(next!==current)saveAndSet(next);
  };
  const handleEditSave=(roundNumber,bids,tricks)=>{handleAction({type:"editRound",roundNumber,bids,tricks});setEditingRound(null);};
  const openRecord=(tab="Overview")=>{setRecordTab(tab);setScreen(tab==="Players"?"players":"record");};
  const navigate=next=>{if(next===screen)return; if(next==="record")openRecord();else if(next==="players")openRecord("Players");else setScreen(next);};
  const exportBackup=()=>{
    let payload;
    if(recordBlocked){payload={format:"the-deuce-raw-recovery",record:localStorage.getItem(RECORD_KEY),active:localStorage.getItem(SAVE_KEY)};}
    else{payload=backupPayload(recordRef.current,gameRef.current);if(loaded.error&&!gameRef.current)payload.unreadableActive=localStorage.getItem(SAVE_KEY);}
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download="the-deuce-"+(recordBlocked?"recovery":"backup")+"-"+new Date().toISOString().slice(0,10)+".json";
    document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  };
  const restoreBackup=(raw,replaceActive)=>{
    const incoming=validateBackup(raw,migrateGame);
    let base=recordRef.current;
    if(isFinished(gameRef.current)){const previous=attachIdentity(base,gameRef.current);base=archiveGame(previous.record,previous.game);}
    const merged=mergeBackup(base,incoming);
    let nextRecord=merged.record,nextActive=null;
    if(merged.active&&(replaceActive||(!gameRef.current&&!loaded.error))){
      const prepared=attachIdentity(nextRecord,merged.active);nextActive=prepared.game;
      nextRecord=archiveGame(prepared.record,nextActive);
    }
    persistRecord(nextRecord);
    if(nextActive){
      if(!saveGame(nextActive))return "Archive merged ("+merged.added+" new games), but active game could not be restored. Your previous active save is unchanged.";
      gameRef.current=nextActive;setGameState(nextActive);setStorageError(null);setShowHistory(false);setEditingRound(null);
    }
    return "Restored "+merged.added+" new game"+(merged.added===1?"":"s")+". Existing records kept; duplicate IDs skipped."+(nextActive?" Saved game restored.":" Saved game unchanged.");
  };
  const finished=isFinished(gameState),showTrumpPicker=needsTrump(gameState);
  const dealer=gameState?getDealerForRound(gameState.seatOrder,gameState.players,gameState.initialSeatIdx,gameState.currentRound):null;
  const showTabs=["home","record","players","guide","settings"].includes(screen);
  useEffect(()=>{document.documentElement.classList.toggle("app-has-tabs",showTabs);return()=>document.documentElement.classList.remove("app-has-tabs");},[showTabs]);
  const normalView=screen==="game"?(showHistory?"history":showTrumpPicker?"trump":"game"):screen;
  return <>
    <FontLoader/>
    <div className={"app-shell"+(showTabs?" has-tabs":"")+(prefs.reducedMotion?" reduce-motion":"")+(prefs.largeReference?" large-reference":"")} style={{background:DS.color.bg,display:"flex",flexDirection:"column",overflow:"hidden",fontFamily:DS.font.sans,maxWidth:480,margin:"0 auto",paddingTop:"env(safe-area-inset-top, 0px)",paddingBottom:showTabs?undefined:"env(safe-area-inset-bottom, 0px)",paddingLeft:"env(safe-area-inset-left, 0px)",paddingRight:"env(safe-area-inset-right, 0px)"}}>
      {storageError&&<div role="alert" className="record-error">{storageError}</div>}
      {recordError&&screen!=="record"&&screen!=="players"&&<div role="alert" className="record-error">{recordError}</div>}
      <div className="app-page" key={normalView}>
      {screen==="home"&&<HomeScreen onNewGame={()=>setScreen("setup")} onContinue={()=>setScreen(finished?"summary":"game")} game={gameState} finished={finished} pwa={pwa} canUpdate={!storageError&&!recordError} record={record}/>}
      {screen==="setup"&&<SetupScreen onStart={requestStart} onBack={()=>setScreen("home")} profiles={record.profiles}/>}
      {screen==="game"&&gameState&&!showHistory&&!showTrumpPicker&&<GameScreen gameState={gameState} onAction={handleAction} onShowHistory={()=>setShowHistory(true)} onAbandon={()=>setScreen("home")} onRules={()=>openGuide("quick")}/>}
      {screen==="game"&&gameState&&showTrumpPicker&&<TrumpSelector dealerName={dealer?.name||"Dealer"} onSelect={suit=>handleAction({type:"setTrump",suit})} onRules={()=>openGuide("quick")} onExit={()=>setScreen("home")}/>}
      {screen==="game"&&gameState&&showHistory&&!showTrumpPicker&&<HistoryScreen gameState={gameState} onClose={()=>setShowHistory(false)} onEdit={n=>{setEditingRound(n);setShowHistory(false);}}/>}
      {screen==="summary"&&gameState&&<SummaryScreen gameState={gameState} onPlayAgain={()=>startGame(initGame(gameState.players,gameState.teams,gameState.seatOrder,gameState.initialSeatIdx,gameState.config))} onNewTeams={()=>setScreen("setup")} onHome={()=>setScreen("home")} record={record} onRecord={()=>openRecord("Games")}/>}
      {(screen==="record"||screen==="players")&&<RecordScreen key={recordTab} record={record} initialTab={recordTab} playersOnly={screen==="players"} onRename={(id,name)=>persistRecord(renameProfile(recordRef.current,id,name))} onAdd={name=>persistRecord(addProfile(recordRef.current,name))} onExport={exportBackup} onRestore={restoreBackup} hasActive={!!gameState} error={recordError} blocked={recordBlocked}/>}
      {screen==="settings"&&<SettingsScreen viewportInfo={viewportInfo} prefs={prefs} onPrefs={changePrefs} onBackup={()=>openRecord("Backup")} pwa={pwa} canUpdate={!storageError&&!recordError} gameCount={record.games.length} profileCount={record.profiles.length}/>}
      {screen==="guide"&&<GuideScreen onStart={()=>setScreen("setup")} scoreFn={calcRoundScore} game={null} suits={SUITS} Sigil={Sigil}/>}
      </div>
      {showTabs&&<BottomNav screen={screen} onNavigate={navigate} disabled={pwa.updating}/>}
      <dialog ref={guideDialog} className="guide-dialog" onCancel={e=>{e.preventDefault();closeGuide();}} aria-label={guideMode==="quick"?"Quick rules reference":"The Deuce rulebook"}>
        {guideMode==="quick"&&<section className="app-panel guide-shell"><header className="guide-header"><div><small>During gameplay</small><h1>QUICK REFERENCE</h1></div><button type="button" className="guide-action" onClick={closeGuide}>Close</button></header><div className="app-scroll guide-body"><QuickReference scoreFn={calcRoundScore} game={gameState} onFull={()=>setGuideMode("full")}/></div></section>}
        {guideMode==="full"&&<GuideScreen onBack={closeGuide} startLabel="Return to game" onStart={closeGuide} scoreFn={calcRoundScore} game={screen==="game"?gameState:null} suits={SUITS} Sigil={Sigil}/>}
      </dialog>
      <EditSheet visible={editingRound!==null} roundNumber={editingRound} gameState={gameState} onSave={handleEditSave} onClose={()=>setEditingRound(null)}/>
      <Sheet visible={!!pendingGame} onClose={()=>setPendingGame(null)} title="Replace Saved Game?">
        <UI style={{marginBottom:24}}>Starting this game will replace the unfinished saved game on this device. Completed games are archived separately.</UI>
        {recordError&&<UI color={DS.color.negative} style={{marginBottom:12}}>{recordError}</UI>}
        <div style={{display:"flex",flexDirection:"column",gap:10}}><Btn label="Begin New Game" onClick={()=>startGame(pendingGame)}/><Btn label="Cancel" variant="secondary" onClick={()=>setPendingGame(null)}/></div>
      </Sheet>
    </div>
  </>;
}
