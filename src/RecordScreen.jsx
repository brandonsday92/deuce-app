import React,{useState,useMemo,useRef} from "react";
import {variants,variantLabel,gameDate,filterGames,computeStats,displayName,ranking,performance,recap} from "./record.js";
const inks=["#76B5A1","#91B0C6","#B4B7BD","#DB8B94"];
const pct=s=>s.played?Math.round(s.wins/s.played*100):0;
const wld=s=>s.wins+"W · "+s.losses+"L · "+s.draws+"D";
const signed=n=>n>0?"+"+n:String(n);
function Action({children,onClick,disabled=false,primary=false}){return <button type="button" className={"record-action "+(primary?"primary":"")} onClick={onClick} disabled={disabled}>{children}</button>;}
function StatsRow({label,value}){return <div className="record-stat-row"><span>{label}</span><strong>{value}</strong></div>;}
function Metric({label,value}){return <div className="record-metric"><small>{label}</small><strong>{value}</strong></div>;}
function PairLabel({record,pair}){return pair.ids.map(id=>displayName(record,id)).join(" & ");}
function members(g,t,record){return t.playerIds.map(id=>{const p=g.players.find(x=>x.id===id);return displayName(record,p.profileId,p.name);}).join(" & ");}
function Chart({game}){
 const {teams,rounds}=game,all=[0,...rounds.flatMap(r=>teams.map(t=>r.runningTotals[t.id]??0))],lo=Math.min(...all),hi=Math.max(...all),range=Math.max(hi-lo,1);
 const x=n=>32+n*260/13,y=n=>122-(n-lo)*102/range;
 return <div className="record-chart"><svg role="img" aria-label="Running scores over 13 rounds" viewBox="0 0 310 148" width="100%">
  {[lo,(lo+hi)/2,hi].map((n,i)=><g key={i}><line x1="32" y1={y(n)} x2="292" y2={y(n)} stroke="#39342C"/><text x="28" y={y(n)+3} textAnchor="end" fill="#A7A9AC" fontSize="9">{Math.round(n)}</text></g>)}
  {teams.map((t,i)=><polyline key={t.id} points={[[0,0],...rounds.map(r=>[r.roundNumber,r.runningTotals[t.id]??0])].map(([r,v])=>x(r)+","+y(v)).join(" ")} fill="none" stroke={inks[i%inks.length]} strokeWidth="2" strokeLinejoin="round"/>)}
  {[0,4,8,13].map(n=><text key={n} x={x(n)} y="141" textAnchor="middle" fill="#A7A9AC" fontSize="10">{n}</text>)}
 </svg><div className="record-legend">{teams.map((t,i)=><span key={t.id} style={{color:inks[i%inks.length]}}>● {t.name}</span>)}</div></div>;
}
export function ShareRecap({game,record}){
 const [open,setOpen]=useState(false),[message,setMessage]=useState("");const txt=recap(game,record);
 const share=async()=>{if(navigator.share){try{await navigator.share({title:"The Deuce",text:txt});return;}catch(e){if(e.name==="AbortError")return;}}setOpen(true);};
 const copy=async()=>{try{await navigator.clipboard.writeText(txt);setMessage("Copied.");}catch{setMessage("Select and copy the text below.");}};
 return <div className="recap-tools"><Action onClick={share}>Share results</Action>{open&&<div className="record-panel"><textarea readOnly value={txt} aria-label="Game recap" rows={8} onFocus={e=>e.target.select()}/><Action onClick={copy}>Copy recap</Action><div role="status">{message}</div></div>}</div>;
}
export function PerformanceDetails({game,record}){
 const perf=performance(game),rank=ranking(game),winner=rank.find(r=>r.outcome==="W");
 return <details className="record-details"><summary>Performance & score progression</summary>
   <Chart game={game}/>
   <div className="record-grid two"><Metric label="Lead changes" value={perf.changes}/><Metric label="Winner's largest deficit" value={winner?perf.deficit+" pts":"—"}/></div>
   {winner&&<StatsRow label="Final outright points lead began" value={perf.turning?"Round "+perf.turning:"No outright lead"}/>}
   {perf.rows.map(r=>{const t=game.teams.find(t=>t.id===r.id);return <div className="record-panel" key={r.id}><strong>{t.name}</strong><StatsRow label="Contracts fulfilled" value={r.made+"/13 ("+Math.round(r.made/13*100)+"%)"}/><StatsRow label="Best round" value={"R"+r.bestRound+" · "+signed(r.best)}/><StatsRow label="Worst round" value={"R"+r.worstRound+" · "+signed(r.worst)}/></div>})}
   <details className="record-details"><summary>All 13 rounds</summary>{game.rounds.map(r=><div key={r.roundNumber} className="record-panel"><strong>Round {r.roundNumber}</strong>{game.teams.map(t=><StatsRow key={t.id} label={t.name+" · "+r.teamBids[t.id]+" bid / "+r.actualTricks[t.id]+" won"} value={signed(r.scores[t.id])+" ("+r.runningTotals[t.id]+")"}/>)}<small>{game.players.map(p=>p.name+": "+(r.bids[p.id]??0)).join(" · ")}</small></div>)}</details>
 </details>;
}
function GameDetail({game,record,onBack}){
 const rank=ranking(game);
 return <><Action onClick={onBack}>← All games</Action><div className="record-panel"><small>{gameDate(game)} · {variantLabel(game)}</small><h2>{rank.some(r=>r.outcome==="W")?"The Title":"Equal Mastery"}</h2>{rank.map(r=><div key={r.team.id} className="record-result"><div><strong>{r.team.name} · {r.outcome==="W"?"Victory":r.outcome==="D"?"Draw":"Loss"}</strong><small>{members(game,r.team,record)} · {r.tricks} tricks</small></div><b>{r.score}</b></div>)}</div><ShareRecap game={game} record={record}/><PerformanceDetails game={game} record={record}/></>;
}
function PlayerDetail({profile,stats,record,onRename,onBack}){
 const [name,setName]=useState(profile.name),[message,setMessage]=useState("");
 const p=stats.players.find(x=>x.id===profile.id)||{played:0,wins:0,losses:0,draws:0,recent:[],variants:{},bidCount:0,streak:0,longest:0};
 const pairs=stats.partners.filter(x=>x.ids.includes(profile.id)),opps=stats.opponents.filter(x=>x.ids.includes(profile.id));
 const preferred=Object.entries(p.variants).sort((a,b)=>b[1]-a[1])[0];
 return <><Action onClick={onBack}>← Players</Action><div className="record-panel"><small>Player dossier</small><h2>{profile.name}</h2><div className="record-grid three"><Metric label="Played" value={p.played}/><Metric label="Victories" value={p.wins}/><Metric label="Win rate" value={pct(p)+"%"}/></div><p>{wld(p)}</p><div className="recent-results">{p.recent.map((r,i)=><span key={i} className={"recent-"+r}>{r}</span>)}</div><StatsRow label="Highest team score" value={p.bestScore??"—"}/><StatsRow label="Average individual bid" value={p.bidCount?(p.bidSum/p.bidCount).toFixed(1):"—"}/><StatsRow label="Current / longest win streak" value={p.streak+" / "+p.longest}/><StatsRow label="Most played variant" value={preferred?variants.find(v=>v[0]===preferred[0])?.[1]:"—"}/></div>
 <details className="record-details"><summary>Edit player name</summary><div className="record-form"><input aria-label="Player name" maxLength={500} value={name} onChange={e=>setName(e.target.value)}/><Action onClick={()=>{try{onRename(profile.id,name);setMessage("Name saved.");}catch(e){setMessage(e.message);}}}>Save</Action></div><small role="status">{message}</small></details>
 <h3>Partnerships</h3>{pairs.length?pairs.map(s=><div className="record-panel" key={s.ids.join("|")}><StatsRow label={displayName(record,s.ids.find(id=>id!==profile.id))} value={pct(s)+"%"}/><small>{s.played} games together · {wld(s)}</small></div>):<p>No partnerships recorded.</p>}
 <h3>Head-to-head</h3>{opps.length?opps.map(s=>{const first=s.ids[0]===profile.id;return <div className="record-panel" key={s.ids.join("|")}><StatsRow label={displayName(record,s.ids.find(id=>id!==profile.id))} value={(first?s.wins:s.losses)+"W · "+(first?s.losses:s.wins)+"L · "+s.draws+"D"}/><small>{s.played} opposing games</small></div>}):<p>No opposing games recorded.</p>}</>;
}
function Backup({onExport,onRestore,hasActive,blocked}){
 const [file,setFile]=useState(null),[replace,setReplace]=useState(false),[message,setMessage]=useState(""),[busy,setBusy]=useState(false);
 const input=useRef(null);
 const restore=async()=>{if(!file||busy)return;setBusy(true);setMessage("");try{if(file.size>12*1024*1024)throw Error("Backup exceeds 12 MB.");const raw=JSON.parse(await file.text());if(replace&&!window.confirm("Replace the saved game on this device with the backup's active game? The archive is merged, not replaced."))return;setMessage(onRestore(raw,replace));setFile(null);if(input.current)input.current.value="";}catch(e){setMessage(e.message||"Restore failed. Existing data was kept.");}finally{setBusy(false);}};
 return <div className="record-panel"><h3>Backup & restore</h3><p>Everything is stored on this device. Save a backup regularly, or move it to another device. No account or server is required.</p><Action primary onClick={()=>{try{onExport();setMessage("Backup download requested. Check Files or Downloads.");}catch(e){setMessage(e.message);}}}>{blocked?"Export raw recovery data":"Export JSON backup"}</Action>
 {!blocked&&<><label className="record-file">Select a Deuce backup<input ref={input} type="file" accept=".json,application/json" onChange={e=>setFile(e.target.files?.[0]??null)}/></label><label className="record-check"><input type="checkbox" checked={replace} onChange={e=>setReplace(e.target.checked)}/> Replace existing active game with imported active game (optional)</label><p>{hasActive?"Your current game is kept by default.":"The backup's active game can be restored if none exists."} Duplicate game IDs are skipped; local profiles and games take precedence.</p><Action disabled={!file||busy} onClick={restore}>{busy?"Restoring…":"Merge backup"}</Action></>}
 <p role="status">{message}</p></div>;
}
export function RecordScreen({record,initialTab="Overview",onBack,playersOnly=false,onRename,onAdd,onExport,onRestore,hasActive,error,blocked}){
 const [tab,setTab]=useState(initialTab),[variant,setVariant]=useState("all"),[gameId,setGameId]=useState(null),[profileId,setProfileId]=useState(null),[newName,setNewName]=useState(""),[message,setMessage]=useState("");
 const games=useMemo(()=>filterGames(record.games,variant),[record.games,variant]),stats=useMemo(()=>computeStats(record,games),[record,games]);
 const newest=[...games].sort((a,b)=>(b.completedAt??b.archivedAt??"").localeCompare(a.completedAt??a.archivedAt??"")),game=record.games.find(g=>g.gameId===gameId),profile=record.profiles.find(p=>p.id===profileId);
 const best=stats.players.filter(p=>p.played).sort((a,b)=>b.wins-a.wins)[0];
 const high=games.flatMap(g=>ranking(g).map(r=>({g,...r}))).sort((a,b)=>b.score-a.score)[0];
 const comeback=games.filter(g=>ranking(g).some(r=>r.outcome==="W")).map(g=>({g,p:performance(g)})).sort((a,b)=>b.p.deficit-a.p.deficit)[0];
 const streak=stats.players.filter(p=>p.played).sort((a,b)=>b.longest-a.longest)[0];
 const switchTab=t=>{setTab(t);setGameId(null);setProfileId(null);setMessage("");};
 return <div className="app-panel record-shell"><header className="record-header"><div><h1>{playersOnly?"Players":"The Record"}</h1><small>{playersOnly?record.profiles.length+" saved profiles":record.games.length+" completed games"}</small></div>{onBack&&<Action onClick={onBack}>Home</Action>}</header>
 {error&&<div className="record-error" role="alert">{error}</div>}
 {!playersOnly&&<nav className="record-tabs record-tabs-main" aria-label="Record sections">{["Overview","Games","Teams","Backup"].map(t=><button key={t} type="button" aria-pressed={tab===t} onClick={()=>switchTab(t)}>{t}</button>)}</nav>}
 {tab!=="Backup"&&!game&&<label className="record-filter">Variant<select value={variant} onChange={e=>setVariant(e.target.value)}>{variants.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>}
 <div className="app-scroll record-body">
 {game&&tab==="Games"?<GameDetail game={game} record={record} onBack={()=>setGameId(null)}/>:profile&&tab==="Players"?<PlayerDetail key={profile.id} profile={profile} record={record} stats={stats} onRename={onRename} onBack={()=>setProfileId(null)}/>:<>
 {tab==="Overview"&&<><div className="record-grid three"><Metric label="Games" value={games.length}/><Metric label="Players" value={stats.players.filter(p=>p.played).length}/><Metric label="Rounds" value={games.length*13}/></div><h3>Record holders</h3>{games.length?<div className="record-panel"><StatsRow label="Most victories" value={best?best.name+" · "+best.wins:"—"}/><StatsRow label="Highest team score" value={high?members(high.g,high.team,record)+" · "+high.score:"—"}/><StatsRow label="Biggest comeback" value={comeback?comeback.p.deficit+" pts":"—"}/><StatsRow label="Longest winning streak" value={streak?streak.name+" · "+streak.longest:"—"}/></div>:<p>Finish a game to begin your record. Completed games are archived automatically.</p>}<Action onClick={()=>switchTab("Games")}>Browse games</Action><Action onClick={()=>switchTab("Backup")}>Backup your record</Action></>}
 {tab==="Games"&&<>{newest.length?newest.map(g=>{const rank=ranking(g),winner=rank.find(r=>r.outcome==="W");return <button className="record-game-card" type="button" key={g.gameId} onClick={()=>setGameId(g.gameId)}><small>{gameDate(g)} · {variantLabel(g)}</small><strong>{winner?members(g,winner.team,record):"Equal Mastery"}</strong><span>{rank.map(r=>r.score).join(" – ")} <span>›</span></span></button>}):<p>No completed games for this variant.</p>}</>}
 {tab==="Players"&&<><div className="record-form"><input aria-label="New player name" placeholder="New player name" maxLength={500} value={newName} onChange={e=>setNewName(e.target.value)}/><Action disabled={!newName.trim()||!!error} onClick={()=>{try{onAdd(newName);setNewName("");setMessage("Player added.");}catch(e){setMessage(e.message);}}}>Add</Action></div><small role="status">{message}</small>{!stats.players.length&&<p>No players yet. Add a name above or start your first game.</p>}{stats.players.map(p=><button type="button" className="record-player-card" key={p.id} onClick={()=>setProfileId(p.id)}><div><strong>{p.name}</strong><small>{p.played} played · {wld(p)}</small></div><b>{pct(p)}%</b></button>)}</>}
 {tab==="Teams"&&<><h3>Partnership pairs</h3>{stats.partners.length?stats.partners.map(s=><div className="record-panel" key={s.ids.join("|")}><StatsRow label={<PairLabel record={record} pair={s}/>} value={pct(s)+"%"}/><small>{s.played} games together · {wld(s)}</small></div>):<p>No partnerships recorded.</p>}<h3>Head-to-head</h3>{stats.opponents.map(s=><div className="record-panel" key={s.ids.join("|")}><strong>{displayName(record,s.ids[0])} vs {displayName(record,s.ids[1])}</strong><StatsRow label={displayName(record,s.ids[0])+" wins"} value={s.wins}/><StatsRow label={displayName(record,s.ids[1])+" wins"} value={s.losses}/><StatsRow label="Tied head-to-head" value={s.draws}/></div>)}<p>Opponents are compared by their team points, then tricks. Partnership statistics count pairs, even in larger teams.</p></>}
 {tab==="Backup"&&<Backup onExport={onExport} onRestore={onRestore} hasActive={hasActive} blocked={blocked}/>}
 </>}
 </div></div>;
}
