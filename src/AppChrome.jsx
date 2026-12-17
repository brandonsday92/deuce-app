import React, {useEffect,useId,useRef} from "react";

const tabs=[ ["home","Home"], ["record","Record"], ["players","Players"], ["guide","Guide"], ["settings","Settings"] ];
export function AppIcon({name,size=24}){
 const shapes={
  home:<><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></>,
  record:<><path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h4"/><path d="M3 7v15h13"/></>,
  players:<><circle cx="9" cy="8" r="3"/><path d="M2.5 20v-2a6.5 6.5 0 0 1 13 0v2M16 5.5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3.5 4.8V20"/></>,
  guide:<><path d="M12 5v16M12 5C9 2 5 3 2 4v15c3-1 7-2 10 1 3-3 7-2 10-1V4c-3-1-7-2-10 1Z"/><path d="M5 8h4m6 0h4M5 12h4m6 0h4"/></>,
  settings:<><path d="m10 3-.6 2.3-1.8 1L5.3 6 3 10l1.7 1.6v2L3 15l2.3 4 2.3-.6 1.8 1 .6 2.6h4l.6-2.6 1.8-1 2.3.6 2.3-4-1.7-1.4v-2l1.7-1.6-2.3-4-2.3.3-1.8-1L14 3z"/><circle cx="12" cy="12" r="3"/></>,
  arrow:<path d="m9 5 7 7-7 7"/>,
  close:<path d="m6 6 12 12M18 6 6 18"/>,
  play:<path d="m8 5 12 7-12 7z"/>,
  plus:<path d="M12 5v14M5 12h14"/>,
 };
 return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]}</svg>;
}
export function BottomNav({screen,onNavigate,disabled}){
 return <nav className="app-tabbar" aria-label="Main navigation">{tabs.map(([id,label])=><button key={id} type="button" aria-current={screen===id?"page":undefined} onClick={()=>onNavigate(id)} disabled={disabled}><span className="app-tab-icon"><AppIcon name={id}/></span><span>{label}</span></button>)}</nav>;
}
export function NativeSheet({onClose,title,children}){
 const ref=useRef(null), closeRef=useRef(onClose), titleId=useId();
 closeRef.current=onClose;
 useEffect(()=>{const dialog=ref.current,previous=document.activeElement;dialog.showModal();return()=>{if(dialog.open)dialog.close();if(previous?.isConnected)previous.focus({preventScroll:true});};},[]);
 const outside=useRef(false);
 return <dialog ref={ref} className="native-sheet" aria-labelledby={titleId} onCancel={e=>{e.preventDefault();closeRef.current();}} onPointerDown={e=>{outside.current=e.target===e.currentTarget;}} onClick={e=>{if(outside.current&&e.target===e.currentTarget)closeRef.current();outside.current=false;}}>
   <section className="sheet-card"><div className="sheet-grabber" aria-hidden="true"/><header className="sheet-header"><h2 id={titleId}>{title||"Options"}</h2><button type="button" autoFocus className="sheet-close" onClick={onClose} aria-label="Close sheet"><AppIcon name="close" size={20}/></button></header><div className="app-scroll sheet-content">{children}</div></section>
 </dialog>;
}
export const LAST_VIEW_KEY="the_deuce_last_view_v1";
export function launchView(game,finished,storage){if(!game||finished)return "home";try{return storage.getItem(LAST_VIEW_KEY)==="game"?"game":"home";}catch{return "home";}}
