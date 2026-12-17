import React,{useState,useEffect,useRef} from "react";
import {rules,variantGuide,lessons,scoreBreakdown} from "./rules.js";
import {AppUtilities,VERSION} from "./pwa.jsx";
function Action({children,onClick,primary=false,disabled=false}){return <button type="button" className={"guide-action "+(primary?"primary":"")} disabled={disabled} onClick={onClick}>{children}</button>;}
function RuleBlock({rule,open=false}){return <details className="guide-block" open={open||undefined}><summary>{rule.title}</summary>{rule.text.map((t,i)=><p key={i}>{t}</p>)}{rule.note&&<p className="guide-note">{rule.note}</p>}</details>;}
export function QuickReference({scoreFn,game,onFull}){
 const n=game?.config?.playerCount??4,r=game?.currentRound??1;
 const choose=n===4&&r===13;
 return <div className="guide-content">
 <div className="guide-highlight"><strong>{choose?"Dealer chooses trump before dealing":"Flip trump after dealing"}</strong><p>{choose?"Four players, round 13: no card remains to flip.":"Remove the flipped card from play, even if it is The Deuce."}</p></div>
 {["bids","tricks","deuce","force","score","end"].map(id=><RuleBlock key={id} rule={rules.find(x=>x.id===id)} open={id==="score"}/>)}
 <Calculator scoreFn={scoreFn} game={game}/><Action onClick={onFull}>Full rulebook</Action>
 </div>;
}
export function Calculator({scoreFn,game}){
 const [variant,setVariant]=useState(()=>game?.config?.playerCount===6?(game.config.teamCount===3?"6a":"6b"):String(game?.config?.playerCount??4));
 const [round,setRound]=useState(game?.currentRound??7),[bid,setBid]=useState(5),[won,setWon]=useState(7);
 const v=variantGuide.find(x=>x.key===variant)||variantGuide[2],cap=Math.min(round,v.cap),teamSize=v.players<=3?1:v.players===4||v.key==="6a"?2:v.key==="6b"?3:4,maxBid=cap*teamSize;
 const b=Math.min(bid,maxBid),w=Math.min(won,cap),s=scoreBreakdown(b,w,scoreFn);
 const adjust=(newVariant,newRound)=>{const x=variantGuide.find(y=>y.key===newVariant),c=Math.min(newRound,x.cap),size=x.players<=3?1:x.players===4||x.key==="6a"?2:x.key==="6b"?3:4;setBid(old=>Math.min(old,c*size));setWon(old=>Math.min(old,c));};
 const field=(label,value,max,onChange)=> <label className="guide-field">{label}<select value={value} onChange={e=>onChange(Number(e.target.value))}>{Array.from({length:max+1},(_,i)=><option key={i} value={i}>{i}</option>)}</select></label>;
 return <section className="guide-calculator"><h3>Scoring calculator</h3><p>Practice only. This never changes your saved game.</p>
 <label className="guide-field">Variant<select value={variant} onChange={e=>{setVariant(e.target.value);adjust(e.target.value,round);}}>{variantGuide.map(x=><option value={x.key} key={x.key}>{x.players} players · {x.structure}</option>)}</select></label>
 <label className="guide-field">Round<select value={round} onChange={e=>{const n=Number(e.target.value);setRound(n);adjust(variant,n);}}>{Array.from({length:13},(_,i)=><option key={i+1}>{i+1}</option>)}</select></label>
 <div className="guide-two">{field(teamSize===1?"Individual bid":"Team contract",b,maxBid,setBid)}{field("Tricks won",w,cap,setWon)}</div>
 <div className="guide-score" aria-live="polite"><small>{s.met?"Contract fulfilled":"Contract missed"}</small><strong style={{color:s.met?"#8AB491":"#C18E8E"}}>{s.total>0?"+":""}{s.total}</strong><span>{s.base} base {s.extra?" + "+s.extra+" extra":""} points</span></div>
 <p>{cap} cards per player. Combined bids may exceed available tricks; actual tricks cannot.</p>
 <div className="guide-two"><Action onClick={()=>{setVariant("4");setRound(7);setBid(5);setWon(7);}}>Success example</Action><Action onClick={()=>{setVariant("4");setRound(7);setBid(6);setWon(5);}}>Failure example</Action></div>
 </section>;
}
function Learn({onRule,onStart,startLabel="Start a game"}){
 const [step,setStep]=useState(0),[answer,setAnswer]=useState(null);const lesson=lessons[step];
 const move=n=>{setStep(n);setAnswer(null);};
 return <section className="guide-lesson"><div className="guide-progress" aria-label={"Lesson "+(step+1)+" of "+lessons.length}>{lessons.map((_,i)=><i key={i} className={i<=step?"done":""}/>)}</div><small>STEP {step+1} / {lessons.length}</small><h2>{lesson.title}</h2><p>{lesson.body}</p>
 {lesson.question&&<div className="guide-highlight"><strong>{lesson.question}</strong>{lesson.answers.map((x,i)=><button type="button" key={i} className={"guide-action "+(answer===i?"selected":"")} onClick={()=>setAnswer(i)} aria-pressed={answer===i}>{x}</button>)}{answer!==null&&<p role="status">{answer===lesson.correct?"Correct. ":"Not quite. "}{lesson.why}</p>}</div>}
 <Action onClick={()=>onRule(lesson.rule)}>Read related rule</Action><div className="guide-two"><Action disabled={step===0} onClick={()=>move(step-1)}>Previous</Action><Action primary disabled={!!lesson.question&&answer!==lesson.correct} onClick={()=>step<lessons.length-1?move(step+1):onStart()}>{step===lessons.length-1?startLabel:"Next"}</Action></div><Action onClick={()=>move(0)}>Restart guide</Action></section>;
}
function Variants(){return <div>{variantGuide.map(v=><details className="guide-block" key={v.key}><summary>{v.players} players · {v.structure}</summary><p>{v.detail}</p><p>Hand cap: {v.cap} · 13 rounds · Final deal: {v.players*v.cap} cards</p><div className="guide-seats" aria-label="Clockwise seating order">{v.seats.map((s,i)=><span key={i} style={{borderColor:["#76B5A1","#91B0C6","#B4B7BD"][s.charCodeAt(0)-65]}}>{i+1}<b>{s}</b></span>)}</div></details>)}</div>;}
function Sigils({suits,Sigil}){return <div className="guide-content">{suits.map((s,i)=><div key={s.id} className="guide-sigil"><Sigil which={s.sigil} color={s.ink} size={46}/><div><strong style={{color:s.ink}}>{s.label}</strong><p>{s.pillar} · {["Emerald green · nested diamond","Steel blue · ring and dot","Steel grey · nested hexagon","Crimson · spearhead"][i]}</p></div></div>)}<div className="guide-sigil"><img src="/icon.svg" alt="Gold Sovereign coin" width="64" height="64"/><div><strong>The Deuce · Sovereign 2</strong><p>The only gold coin in the deck. It wins any trick and has an optional forced-trump trigger when it leads. It is not a fifth suit.</p></div></div><p>Vanguard, Oracle and Shadow reference rival agencies. Sovereign represents the Accord itself, the authority they answer to.</p></div>;}
export function GuideScreen({initialTab="Rules",onBack,onStart,startLabel,scoreFn,game,suits,Sigil}){
 const [tab,setTab]=useState(initialTab),[query,setQuery]=useState(""),[opened,setOpened]=useState(null);
 const body=useRef(null),tabs=["Rules","Learn","Variants","Sigils","Score"];
 useEffect(()=>{if(body.current)body.current.scrollTop=0;},[tab]);
 const shown=rules.filter(r=>(r.title+" "+r.text.join(" ")+" "+(r.note??"")).toLowerCase().includes(query.trim().toLowerCase()));
 const onRule=id=>{setQuery("");setOpened(id);setTab("Rules");};
 return <section className="app-panel guide-shell"><header className="guide-header"><div><h1>{onBack?"The Rulebook":"Guide"}</h1></div>{onBack&&<Action onClick={onBack}>Back</Action>}</header>
 <nav className="guide-tabs" aria-label="Rulebook sections">{tabs.map(t=><button type="button" key={t} aria-pressed={tab===t} onClick={()=>{setOpened(null);setTab(t);}}>{t}</button>)}</nav>
 <div ref={body} className="app-scroll guide-body">
 {tab==="Rules"&&<><label className="guide-search">Search rules<input type="search" value={query} placeholder="e.g. trump, tie, Deuce" onChange={e=>{setQuery(e.target.value);setOpened(null);}}/></label>{opened&&<div className="guide-highlight"><strong>{rules.find(r=>r.id===opened)?.title}</strong>{rules.find(r=>r.id===opened)?.text.map((t,i)=><p key={i}>{t}</p>)}</div>}{shown.map(r=><RuleBlock key={r.id} rule={r} open={!!query.trim()}/>)}{!shown.length&&<p>No matching rules. Try another word.</p>}<p className="guide-note">Based on The Deuce official project handoff. App-only conventions are labeled separately.</p></>}
 {tab==="Learn"&&<Learn onRule={onRule} onStart={onStart} startLabel={startLabel}/>}
 {tab==="Variants"&&<Variants/>}
 {tab==="Sigils"&&<Sigils suits={suits} Sigil={Sigil}/>}
 {tab==="Score"&&<Calculator scoreFn={scoreFn} game={game}/>}
 </div></section>;
}
export function SettingsScreen({viewportInfo,prefs,onPrefs,onBack,onBackup,pwa,canUpdate,gameCount,profileCount}){
 const [message,setMessage]=useState("");
 const toggle=key=>{try{onPrefs({...prefs,[key]:!prefs[key]});setMessage("Preference saved.");}catch(e){setMessage(e.message);}};
 return <section className="app-panel guide-shell"><header className="guide-header"><div><h1>Settings</h1></div>{onBack&&<Action onClick={onBack}>Home</Action>}</header><div className="app-scroll guide-body">
 <h3>Display</h3><label className="guide-toggle"><div><strong>Reduce motion</strong><p>Skip app transitions. System reduced-motion preference is always respected.</p></div><input type="checkbox" checked={prefs.reducedMotion} onChange={()=>toggle("reducedMotion")}/></label>
 <label className="guide-toggle"><div><strong>Larger rulebook text</strong><p>Make rules and teaching screens easier to read without enlarging gameplay panels.</p></div><input type="checkbox" checked={prefs.largeReference} onChange={()=>toggle("largeReference")}/></label><p role="status">{message}</p>
 <h3>Your data</h3><div className="guide-highlight"><strong>{gameCount} archived games · {profileCount} profiles</strong><p>Data is stored on this device, not in an account. Export a JSON backup to protect it or move it to another device.</p><Action primary onClick={onBackup} disabled={pwa.updating}>Backup & restore</Action></div>
 <h3>Application</h3><p>Version {VERSION} · {pwa.standalone?"Installed app":"Browser"} · {!pwa.online?(pwa.offlineReady?"Offline · ready to play":"Offline · setup incomplete"):(pwa.offlineReady?"Offline ready":"Online play")}</p><AppUtilities pwa={pwa} canUpdate={canUpdate}/>
 {viewportInfo&&<details className="guide-block"><summary>Display diagnostics</summary><p>Screen: {viewportInfo.screenWidth} × {viewportInfo.screenHeight} points<br/>App viewport: {viewportInfo.width} × {viewportInfo.height} points<br/>Visible height: {viewportInfo.visualHeight} points<br/>Safe insets: top {viewportInfo.top}, bottom {viewportInfo.bottom}<br/>Legacy viewport workaround: {viewportInfo.workaround?(viewportInfo.gapDetected?"active · iOS still reports a shortened viewport":"active · shortened viewport no longer detected"):"not needed"}</p></details>}
 <h3>About The Deuce</h3><div className="guide-highlight"><img src="/icon.svg" alt="The Deuce coin" width="64" height="64"/><h2>THE DEUCE</h2><p>A premium trick-taking card game with four geometric sigils, a 52-card deck and thirteen rounds. Strategy is Beautiful.</p><p>This companion scores the physical game, teaches its rules, and records your group's results. No account required.</p></div>
 </div></section>;
}
