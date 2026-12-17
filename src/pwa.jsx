import React, { useEffect, useRef, useState } from "react";
import pkg from "../package.json";
export const VERSION = pkg.version;
export function usePwa() {
  const [waiting, setWaiting] = useState(null);
  const [online,setOnline]=useState(()=>navigator.onLine);
  useEffect(()=>{const sync=()=>setOnline(navigator.onLine);window.addEventListener("online",sync);window.addEventListener("offline",sync);return()=>{window.removeEventListener("online",sync);window.removeEventListener("offline",sync);};},[]);
  const [offlineReady, setOfflineReady] = useState(false);
  const [installEvent, setInstallEvent] = useState(null);
  const [standalone, setStandalone] = useState(() => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");
  const wantsReload = useRef(false);
  const timeout = useRef(null);
  useEffect(() => {
    const onPrompt = e => { e.preventDefault(); setInstallEvent(e); };
    const installed = () => { setInstallEvent(null); setStandalone(true); };
    const media = window.matchMedia("(display-mode: standalone)");
    const mode = () => setStandalone(media.matches || navigator.standalone === true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", installed);
    media.addEventListener?.("change", mode);
    return () => {window.removeEventListener("beforeinstallprompt", onPrompt);window.removeEventListener("appinstalled", installed);media.removeEventListener?.("change", mode);};
  }, []);
  useEffect(() => {
    if (!("serviceWorker" in navigator) || !import.meta.env.PROD) return;
    let alive = true, registration, installing;
    const sw = navigator.serviceWorker;
    const sync = () => {
      if (!alive || !registration) return;
      setWaiting(registration.waiting && sw.controller ? registration.waiting : null);
      setOfflineReady(!!sw.controller && !!registration.active);
    };
    const watchInstall = () => {
      installing?.removeEventListener("statechange", sync);
      installing = registration?.installing;
      installing?.addEventListener("statechange", sync);
      sync();
    };
    const onController = () => {
      sync();
      if (wantsReload.current) { wantsReload.current = false; clearTimeout(timeout.current); window.location.reload(); }
    };
    const check = () => { if (document.visibilityState === "visible") registration?.update().catch(() => {}); };
    sw.addEventListener("controllerchange", onController);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    sw.register("/sw.js", {updateViaCache:"none"}).then(reg => {
      if (!alive) return;
      registration = reg;
      reg.addEventListener("updatefound", watchInstall);
      watchInstall();
      sw.ready.then(sync).catch(() => {});
      check();
    }).catch(() => { if (alive) setError("Offline setup unavailable. You can still play online."); });
    return () => {
      alive=false; clearTimeout(timeout.current); sw.removeEventListener("controllerchange", onController);
      document.removeEventListener("visibilitychange", check);
      window.removeEventListener("online", check);
      registration?.removeEventListener("updatefound", watchInstall);
      installing?.removeEventListener("statechange", sync);
    };
  }, []);
  const install = async () => {
    if (!installEvent) return false;
    try { await installEvent.prompt(); await installEvent.userChoice; setInstallEvent(null); return true; }
    catch { setInstallEvent(null); return false; }
  };
  const applyUpdate = () => {
    if (!waiting || updating) return;
    wantsReload.current = true;
    setUpdating(true); setError("");
    timeout.current = setTimeout(() => { wantsReload.current=false;setUpdating(false);setError("Update not confirmed. Reopen the app when you are ready."); }, 12000);
    try { waiting.postMessage({type:"ACTIVATE_UPDATE"}); }
    catch { clearTimeout(timeout.current);wantsReload.current=false;setUpdating(false);setError("Update could not start. Please try again."); }
  };
  return {waiting,online,offlineReady,installEvent,standalone,updating,error,install,applyUpdate};
}
export function AppUtilities({pwa,canUpdate}) {
  const [help,setHelp] = useState(false);
  const openInstall = async () => { if (!pwa.installEvent || !(await pwa.install())) setHelp(v=>!v); };
  return <div className="pwa-tools">
    {pwa.waiting && <div className="pwa-update" role="status">
      A new version is ready. Apply it when you are not playing.
      <button type="button" disabled={!canUpdate||pwa.updating} onClick={pwa.applyUpdate}>{pwa.updating?"Updating…":"Update now"}</button>
      {!canUpdate&&<div>Resolve the save warning before updating.</div>}
    </div>}
    {!pwa.standalone&&<button type="button" onClick={openInstall} aria-expanded={help}>Install The Deuce</button>}
    {help&&!pwa.standalone&&<div className="pwa-help"><strong>iPhone or iPad</strong><p>Open in Safari, tap Share, choose Add to Home Screen, and enable Open as Web App if offered. Then tap Add.</p><br/><strong>Android</strong><p>Open in Chrome, tap the menu, and choose Install app or Add to Home screen.</p><br/><p>Before switching from a browser to the installed app, finish your current game: some devices keep their saved data separately.</p></div>}
    {pwa.error&&<p role="status" style={{marginTop:8}}>{pwa.error}</p>}
    <div className="pwa-footer"><span>V{VERSION}</span><span>·</span><span>{!pwa.online?(pwa.offlineReady?"Offline · ready to play":"Offline · reconnect to finish setup"):(pwa.offlineReady?"Offline ready":"Online play")}</span></div>
  </div>;
}
