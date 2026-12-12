// V24: local-only records; independent of the active-game storage key.
export const RECORD_KEY="the_deuce_record_v1";
export const emptyRecord=()=>({version:1,profiles:[],games:[]});
export const normalizeName=s=>String(s??"").trim().toLowerCase();
const nameOk=s=>typeof s==="string"&&s.trim().length>0&&s.length<=500;
const idOk=s=>typeof s==="string"&&/^[A-Za-z0-9_.:-]{1,160}$/.test(s)&&!["__proto__","constructor","prototype"].includes(s);
const dateOk=s=>typeof s==="string"&&Number.isFinite(Date.parse(s));
const copy=x=>JSON.parse(JSON.stringify(x));
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
export function newId(){return globalThis.crypto?.randomUUID?.()??("id-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)+"-"+Math.random().toString(36).slice(2));}
// Canonical legacy identity: no random ID on repeated migration of an old completed save.
function stableHash(s){
 let a=2166136261,b=2246822519;
 for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,3266489917);}
 return (a>>>0).toString(16).padStart(8,"0")+(b>>>0).toString(16).padStart(8,"0");
}
export const finished=g=>!!g&&g.rounds.length===13&&g.rounds.every(r=>r.phase==="complete");
export function legacyId(g){
 const payload=[g.players.map(p=>[p.id,p.name,p.teamId]),g.teams.map(t=>[t.id,t.name,t.playerIds]),g.seatOrder,g.initialSeatIdx,g.config.structure,g.rounds.map(r=>[r.phase,g.players.map(p=>r.bids?.[p.id]??0),g.teams.map(t=>r.actualTricks?.[t.id]??0),r.trumpSuit??null])];
 return "legacy-"+stableHash(JSON.stringify(payload));
}
export function attachIdentity(record,game,{fresh=false,now=new Date().toISOString()}={}){
 let profiles=record.profiles.slice(),used=new Set();
 const players=game.players.map(p=>{
   let profile=p.profileId?profiles.find(x=>x.id===p.profileId):null;
   if(!profile)profile=profiles.find(x=>normalizeName(x.name)===normalizeName(p.name));
   if(!profile){let id=!fresh&&idOk(p.profileId)?p.profileId:newId();if(profiles.some(x=>x.id===id))id=newId();profile={id,name:p.name.trim()};profiles.push(profile);}
   assert(!used.has(profile.id),"Two players refer to the same profile.");used.add(profile.id);
   return {...p,profileId:profile.id};
 });
 const gameId=fresh?newId():idOk(game.gameId)?game.gameId:finished(game)?legacyId(game):newId();
 const completedAt=finished(game)?(dateOk(game.completedAt)?game.completedAt:null):null;
 const g={...game,players,gameId,startedAt:fresh?now:dateOk(game.startedAt)?game.startedAt:null,completedAt};
 return {record:{...record,profiles},game:g};
}
export function archiveGame(record,game,now=new Date().toISOString()){
 if(!finished(game))return record;
 assert(idOk(game.gameId)&&game.players.every(p=>record.profiles.some(x=>x.id===p.profileId)),"Missing record identity.");
 const found=record.games.find(x=>x.gameId===game.gameId);
 const archived=copy({...game,completedAt:game.completedAt??found?.completedAt??null,archivedAt:found?.archivedAt??now});
 if(found&&JSON.stringify(found)===JSON.stringify(archived))return record;
 return {...record,games:found?record.games.map(x=>x.gameId===game.gameId?archived:x):[...record.games,archived]};
}
export function renameProfile(record,id,name){
 name=name.trim();assert(nameOk(name),"Enter a valid name.");
 assert(record.profiles.some(p=>p.id===id),"Player not found.");
 assert(!record.profiles.some(p=>p.id!==id&&normalizeName(p.name)===normalizeName(name)),"That name is already used.");
 return {...record,profiles:record.profiles.map(p=>p.id===id?{...p,name}:p)};
}
export function addProfile(record,name){
 name=name.trim();assert(nameOk(name),"Enter a valid name.");
 assert(!record.profiles.some(p=>normalizeName(p.name)===normalizeName(name)),"That name is already used.");
 return {...record,profiles:[...record.profiles,{id:newId(),name}]};
}
export function displayName(record,id,fallback="Unknown"){return record.profiles.find(p=>p.id===id)?.name??fallback;}
export function ranking(g){
 const rows=g.teams.map(t=>({team:t,score:g.rounds[12].runningTotals[t.id]??0,tricks:g.rounds.reduce((s,r)=>s+(r.actualTricks[t.id]??0),0)})).sort((a,b)=>b.score-a.score||b.tricks-a.tricks);
 const top=rows[0];
 return rows.map(r=>({...r,outcome:r.score!==top.score||r.tricks!==top.tricks?"L":rows.filter(x=>x.score===top.score&&x.tricks===top.tricks).length>1?"D":"W"}));
}
const counter=()=>({played:0,wins:0,losses:0,draws:0});
function tally(s,outcome){s.played++;s[outcome==="W"?"wins":outcome==="L"?"losses":"draws"]++;}
const pairKey=(a,b)=>JSON.stringify([a,b].sort());
export const variants=[["all","All games"],["2","2 players"],["3","3 players"],["4","4 players"],["6:3teams2","6 · 3 teams"],["6:2teams3","6 · 2 teams"],["8","8 players"]];
export function variantKey(g){return g.players.length===6?"6:"+g.config.structure:String(g.players.length);}
export const variantLabel=g=>variants.find(x=>x[0]===variantKey(g))?.[1]??g.players.length+" players";
export const gameDate=g=>g.completedAt?new Date(g.completedAt).toLocaleDateString(): "Date unknown";
export function filterGames(games,key){return games.filter(g=>key==="all"||variantKey(g)===key);}
export function computeStats(record,games=record.games){
 const players=new Map(record.profiles.map(p=>[p.id,{...p,...counter(),bidSum:0,bidCount:0,bestScore:null,streak:0,longest:0,recent:[],variants:{}}]));
 const partners=new Map(),opponents=new Map();
 const chronological=[...games].sort((a,b)=>(a.completedAt??a.archivedAt??"").localeCompare(b.completedAt??b.archivedAt??""));
 for(const g of chronological){
  const rank=ranking(g),entries=[];
  for(const r of rank){
   const members=r.team.playerIds.map(id=>g.players.find(p=>p.id===id));
   for(const p of members){
    const s=players.get(p.profileId);if(!s)continue;
    tally(s,r.outcome);s.bestScore=s.bestScore===null?r.score:Math.max(s.bestScore,r.score);
    s.recent.push(r.outcome);s.recent=s.recent.slice(-10);
    s.streak=r.outcome==="W"?s.streak+1:0;s.longest=Math.max(s.longest,s.streak);
    const key=variantKey(g);s.variants[key]=(s.variants[key]??0)+1;
    for(const rd of g.rounds){s.bidSum+=rd.bids[p.id]??0;s.bidCount++;}
    entries.push({id:p.profileId,team:r.team.id,outcome:r.outcome,score:r.score,tricks:r.tricks});
   }
   for(let i=0;i<members.length;i++)for(let j=i+1;j<members.length;j++){
    const ids=[members[i].profileId,members[j].profileId].sort(),key=pairKey(...ids);
    const s=partners.get(key)??{ids,...counter()};tally(s,r.outcome);partners.set(key,s);
   }
  }
  for(let i=0;i<entries.length;i++)for(let j=i+1;j<entries.length;j++){
   let a=entries[i],b=entries[j];if(a.team===b.team)continue;if(a.id>b.id)[a,b]=[b,a];
   const key=pairKey(a.id,b.id),s=opponents.get(key)??{ids:[a.id,b.id],...counter()};
   // Head-to-head compares their teams' actual rank (including nonwinning teams).
   const diff=a.score-b.score||a.tricks-b.tricks;tally(s,diff>0?"W":diff<0?"L":"D");opponents.set(key,s);
  }
 }
 return {players:[...players.values()].sort((a,b)=>b.wins-a.wins||b.played-a.played||a.name.localeCompare(b.name)),partners:[...partners.values()].sort((a,b)=>b.played-a.played),opponents:[...opponents.values()].sort((a,b)=>b.played-a.played)};
}
export function performance(g){
 const rank=ranking(g),winner=rank.find(r=>r.outcome==="W");
 const rows=g.teams.map(t=>{
  const values=g.rounds.map(r=>r.scores[t.id]??0),made=g.rounds.filter(r=>(r.actualTricks[t.id]??0)>=(r.teamBids[t.id]??0)).length;
  return {id:t.id,made,best:Math.max(...values),worst:Math.min(...values),bestRound:values.indexOf(Math.max(...values))+1,worstRound:values.indexOf(Math.min(...values))+1};
 });
 let deficit=0,changes=0,previous=null,turning=null;
 for(const r of g.rounds){
  const totals=g.teams.map(t=>({id:t.id,score:r.runningTotals[t.id]??0})).sort((a,b)=>b.score-a.score);
  const leader=totals[0].score>totals[1].score?totals[0].id:null;
  if(leader){if(previous&&leader!==previous)changes++;previous=leader;}
  if(winner){const own=r.runningTotals[winner.team.id]??0;deficit=Math.max(deficit,totals[0].score-own);
   if(leader===winner.team.id&&turning===null)turning=r.roundNumber;
   if(leader!==winner.team.id)turning=null;
  }
 }
 return {rows,margin:rank[0].score-rank[1].score,trickMargin:rank[0].tricks-rank[1].tricks,deficit,changes,turning};
}
export function recap(g,record){
 const rank=ranking(g),winner=rank.find(r=>r.outcome==="W"),label=t=>t.playerIds.map(id=>{const p=g.players.find(x=>x.id===id);return displayName(record,p.profileId,p.name);}).join(" & ");
 return ["THE DEUCE — Game Results",gameDate(g)+" · "+variantLabel(g),"",winner?"The Title: "+label(winner.team):"Draw: "+rank.filter(r=>r.outcome==="D").map(r=>label(r.team)).join(" / "),...rank.map(r=>r.team.name+" ("+label(r.team)+") — "+r.score+" pts · "+r.tricks+" tricks"),"",winner?(rank[0].score!==rank[1].score?"Victory by "+(rank[0].score-rank[1].score)+" points.":"Points tied; won by "+(rank[0].tricks-rank[1].tricks)+" tricks."):"Tied on points and tricks.","Four Sigils. One Title."].join("\n");
}
function checkedGame(raw,migrate,profiles,completeOnly){
 assert(raw&&typeof raw==="object"&&Array.isArray(raw.players)&&Array.isArray(raw.teams)&&Array.isArray(raw.rounds),"Invalid game.");
 assert(raw.players.every(p=>idOk(p.id)&&nameOk(p.name)&&idOk(p.teamId))&&new Set(raw.players.map(p=>p.id)).size===raw.players.length,"Invalid player list.");
 assert(raw.teams.every(t=>idOk(t.id)&&nameOk(t.name)&&Array.isArray(t.playerIds))&&new Set(raw.teams.map(t=>t.id)).size===raw.teams.length,"Invalid teams.");
 const ids=raw.teams.flatMap(t=>t.playerIds);
 assert(ids.length===raw.players.length&&new Set(ids).size===ids.length&&raw.players.every(p=>raw.teams.some(t=>t.id===p.teamId&&t.playerIds.includes(p.id))),"Invalid team membership.");
 const g=migrate(copy(raw));
 assert(g.rounds.every((r,i)=>i+1<g.currentRound?r.phase==="complete":i+1>g.currentRound?r.phase==="bidding":true),"Invalid round sequence.");
 for(const r of g.rounds){
  const cap=Math.min(r.roundNumber,g.config.cardCap);
  for(const [obj,valid] of [[r.bids,g.players.map(p=>p.id)],[r.actualTricks,g.teams.map(t=>t.id)]]){
   assert(obj&&typeof obj==="object"&&!Array.isArray(obj)&&Object.keys(obj).every(k=>valid.includes(k)&&Number.isInteger(obj[k])&&obj[k]>=0&&obj[k]<=cap),"Invalid round entries.");
  }
  if(r.phase==="complete"||r.phase==="tricks"){
   r.teamBids=Object.fromEntries(g.teams.map(t=>[t.id,t.playerIds.reduce((s,id)=>s+(r.bids[id]??0),0)]));
   if(r.phase==="complete"){r.scores=Object.fromEntries(g.teams.map(t=>{const b=r.teamBids[t.id],a=r.actualTricks[t.id];return [t.id,a>=b?3*b+a-b:-3*b];}));}
  }
 }
 let totals=Object.fromEntries(g.teams.map(t=>[t.id,0]));
 for(const r of g.rounds)if(r.phase==="complete"){for(const t of g.teams)totals[t.id]+=r.scores[t.id];r.runningTotals={...totals};}
 if(completeOnly)assert(finished(g)&&idOk(g.gameId),"Archive contains an incomplete or unidentified game.");
 if(g.gameId!==undefined)assert(idOk(g.gameId),"Invalid game ID.");
 if(completeOnly||g.players.some(p=>p.profileId!==undefined))assert(g.players.every(p=>idOk(p.profileId)&&profiles.some(x=>x.id===p.profileId))&&new Set(g.players.map(p=>p.profileId)).size===g.players.length,"Unknown or duplicate profile.");
 for(const key of ["startedAt","completedAt","archivedAt"])assert(g[key]==null||dateOk(g[key]),"Invalid game date.");
 return g;
}
export function validateRecord(raw,migrate){
 assert(raw&&raw.version===1&&Array.isArray(raw.profiles)&&Array.isArray(raw.games),"Unsupported record format.");
 assert(raw.profiles.length<=10000&&raw.games.length<=10000,"Backup is too large.");
 const profiles=raw.profiles.map(p=>{assert(p&&idOk(p.id)&&nameOk(p.name),"Invalid profile.");return {id:p.id,name:p.name.trim()};});
 assert(new Set(profiles.map(p=>p.id)).size===profiles.length&&new Set(profiles.map(p=>normalizeName(p.name))).size===profiles.length,"Duplicate profiles.");
 const games=raw.games.map(g=>checkedGame(g,migrate,profiles,true));
 assert(new Set(games.map(g=>g.gameId)).size===games.length,"Duplicate game IDs in backup.");
 return {version:1,profiles,games};
}
export function loadRecord(storage,migrate){
 try{const raw=storage.getItem(RECORD_KEY);return {record:raw?validateRecord(JSON.parse(raw),migrate):emptyRecord(),error:null};}
 catch{return {record:emptyRecord(),error:"The Record could not be read. Original data was not deleted. Restore from a valid backup only after exporting the raw data."};}
}
export function backupPayload(record,active){return {format:"the-deuce-backup",version:1,exportedAt:new Date().toISOString(),record,active:active??null};}
export function validateBackup(raw,migrate){
 assert(raw&&raw.format==="the-deuce-backup"&&raw.version===1,"Not a supported Deuce backup.");
 const record=validateRecord(raw.record,migrate);
 const active=raw.active==null?null:checkedGame(raw.active,migrate,record.profiles,false);
 return {record,active};
}
export function mergeBackup(current,incoming){
 const profiles=current.profiles.slice(),mapping=new Map();
 for(const p of incoming.record.profiles){
  const found=profiles.find(x=>x.id===p.id)||profiles.find(x=>normalizeName(x.name)===normalizeName(p.name));
  if(found)mapping.set(p.id,found.id);else{profiles.push(p);mapping.set(p.id,p.id);}
 }
 const remap=g=>{if(!g)return null;const players=g.players.map(p=>({...p,profileId:mapping.get(p.profileId)??p.profileId}));if(players.some(p=>p.profileId!==undefined))assert(new Set(players.map(p=>p.profileId)).size===players.length,"Profile merge would combine two players in one game.");return {...g,players};};
 const games=current.games.slice(),ids=new Set(games.map(g=>g.gameId));let added=0;
 for(const g of incoming.record.games)if(!ids.has(g.gameId)){games.push(remap(g));ids.add(g.gameId);added++;}
 return {record:{version:1,profiles,games},active:remap(incoming.active),added};
}
