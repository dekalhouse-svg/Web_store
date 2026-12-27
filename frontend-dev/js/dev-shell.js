(function(){
  const current=(location.pathname.split("/").pop()||"dashboard.html").split("?")[0];
  document.querySelectorAll(".sidebar-nav a").forEach(a=>{
    const href=(a.getAttribute("href")||"").split("?")[0];
    if(href===current){a.classList.add("active");a.setAttribute("aria-current","page");}
    else {a.classList.remove("active");a.removeAttribute("aria-current");}
  });

  const THEME_KEY="webstore_dev_theme";
  const root=document.documentElement;
  const media=window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  function applyTheme(choice){
    const effective=choice==="system" ? (media && media.matches ? "dark" : "light") : choice;
    root.dataset.theme=effective;
    root.dataset.themePreference=choice;
    document.querySelectorAll("[data-theme-choice]").forEach(button=>{
      button.setAttribute("aria-pressed",String(button.dataset.themeChoice===choice));
    });
  }
  let saved="system";
  try { saved=localStorage.getItem(THEME_KEY)||"system"; } catch(_) {}
  if(!["light","dark","system"].includes(saved)) saved="system";
  applyTheme(saved);
  document.querySelectorAll("[data-theme-choice]").forEach(button=>{
    button.addEventListener("click",()=>{
      const choice=button.dataset.themeChoice;
      if(!["light","dark","system"].includes(choice)) return;
      try { localStorage.setItem(THEME_KEY,choice); } catch(_) {}
      applyTheme(choice);
    });
  });
  if(media){
    const update=()=>{ if((root.dataset.themePreference||saved)==="system") applyTheme("system"); };
    if(media.addEventListener) media.addEventListener("change",update);
    else if(media.addListener) media.addListener(update);
  }
})();


/* Demande d'activation des notifications dès l'arrivée du développeur sur son dashboard. */
(function(){
  if(!/\/pages\/dashboard\.html$/.test(location.pathname) || !window.WebStoreDevAPI || !WebStoreDevAPI.isAuthenticated()) return;
  if(!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
  const SESSION_KEY="webstore_dev_push_prompt_dismissed";
  let dismissed=false;
  try{dismissed=sessionStorage.getItem(SESSION_KEY)==="1";}catch(_){}
  if(Notification.permission==="denied") return;

  function decodeVapidKey(value){
    const padded=value+"=".repeat((4-value.length%4)%4);
    const raw=atob(padded.replace(/-/g,"+").replace(/_/g,"/"));
    return Uint8Array.from(raw,char=>char.charCodeAt(0));
  }
  async function subscribeDevice(){
    const config=await WebStoreDevAPI.getPushPublicKey();
    if(!config.configured || !config.public_key) throw new Error("Les notifications sur cet appareil ne sont pas encore configurées.");
    const registration=await navigator.serviceWorker.register("../service-worker.js");
    await navigator.serviceWorker.ready;
    let subscription=await registration.pushManager.getSubscription();
    if(!subscription){
      subscription=await registration.pushManager.subscribe({
        userVisibleOnly:true,
        applicationServerKey:decodeVapidKey(config.public_key)
      });
    }
    await WebStoreDevAPI.savePushSubscription(subscription.toJSON());
  }
  function showPrompt(){
    if(dismissed || Notification.permission!=="default") return;
    const style=document.createElement("style");
    style.textContent=".ws-push-overlay{position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,.48);display:flex;align-items:center;justify-content:center;padding:18px}.ws-push-dialog{width:min(100%,420px);background:#fff;color:#17231b;border-radius:18px;padding:26px;box-shadow:0 24px 70px rgba(0,0,0,.22);font-family:inherit}.ws-push-icon{width:46px;height:46px;border-radius:14px;background:#eaf7ee;color:#15803d;display:grid;place-items:center;margin-bottom:17px}.ws-push-icon svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.ws-push-dialog h2{font-size:19px;margin:0 0 9px}.ws-push-dialog p{font-size:13px;line-height:1.65;color:#64748b;margin:0 0 20px}.ws-push-actions{display:flex;gap:10px;flex-wrap:wrap}.ws-push-actions button{min-height:43px;border-radius:10px;padding:0 15px;font:600 13px inherit;cursor:pointer}.ws-push-allow{border:0;background:#16a34a;color:#fff;flex:1}.ws-push-later{border:1px solid #dbe3dd;background:#fff;color:#475569}";
    document.head.appendChild(style);
    const overlay=document.createElement("div");
    overlay.className="ws-push-overlay";
    overlay.innerHTML='<section class="ws-push-dialog" role="dialog" aria-modal="true" aria-labelledby="wsPushTitle"><div class="ws-push-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg></div><h2 id="wsPushTitle">Restez informé</h2><p>Autorisez WEB STORE à vous envoyer des notifications importantes : nouveaux messages, alertes sur vos projets et actualités de votre compte, même lorsque le site est fermé.</p><div class="ws-push-actions"><button type="button" class="ws-push-allow">Autoriser les notifications</button><button type="button" class="ws-push-later">Plus tard</button></div></section>';
    document.body.appendChild(overlay);
    const allow=overlay.querySelector(".ws-push-allow");
    const later=overlay.querySelector(".ws-push-later");
    later.addEventListener("click",()=>{try{sessionStorage.setItem(SESSION_KEY,"1");}catch(_){} overlay.remove();});
    allow.addEventListener("click",async()=>{
      allow.disabled=true;
      const original=allow.textContent;
      allow.textContent="Activation…";
      try{
        const permission=await Notification.requestPermission();
        if(permission!=="granted") throw new Error("Autorisation non accordée. Vous pourrez la modifier dans les paramètres de votre navigateur.");
        await subscribeDevice();
        overlay.remove();
      }catch(error){
        const message=overlay.querySelector("p");
        message.textContent=error.message||"Impossible d'activer les notifications sur cet appareil.";
        allow.textContent=original;
        allow.disabled=false;
      }
    });
  }
  async function initialize(){
    try{
      const config=await WebStoreDevAPI.getPushPublicKey();
      if(!config.configured || !config.public_key) return;
      if(Notification.permission==="granted"){
        await subscribeDevice();
        return;
      }
      if(Notification.permission==="default" && !dismissed){
        window.setTimeout(showPrompt,450);
      }
    }catch(error){console.warn("Activation des notifications WEB STORE indisponible :",error);}
  }
  initialize();
})();

/* Invite PWA à l’installation sur toutes les pages de l’espace développeur. */
(function(){const current=document.currentScript;if(!current)return;const script=document.createElement("script");script.src=new URL("pwa-install-prompt.js",current.src).href;script.defer=true;document.head.appendChild(script);})();
