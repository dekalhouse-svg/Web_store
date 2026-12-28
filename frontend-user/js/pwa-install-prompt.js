(function(){
  let installEvent=null, overlay=null;
  const installed=()=>window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
  function reportConfirmedInstallation(force){
    if(!force && !(window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true)) return;
    let id="";
    try{
      id=localStorage.getItem("webstore_pwa_installation_id")||"";
      if(!id){
        id=window.crypto&&crypto.randomUUID?crypto.randomUUID():"ws-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2);
        localStorage.setItem("webstore_pwa_installation_id",id);
      }
    }catch(_){return;}
    const api=(window.WEBSTORE_API_BASE_URL||"https://web-store-back.onrender.com/api").replace(/\/+$/,"");
    fetch(api+"/pwa/installations/track/",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({app:"user",installation_id:id}),keepalive:true}).catch(()=>{});
  }
  window.addEventListener("appinstalled",()=>reportConfirmedInstallation(true));
  window.addEventListener("load",reportConfirmedInstallation);
  window.addEventListener("pageshow",reportConfirmedInstallation);
  function close(){if(overlay){overlay.remove();overlay=null;}}
  function show(){
    if(!installEvent||installed()||overlay)return;
    const style=document.createElement("style");
    style.textContent=".ws-pwa-overlay{position:fixed;inset:0;z-index:100000;background:rgba(15,23,42,.52);display:flex;align-items:center;justify-content:center;padding:18px;font-family:inherit}.ws-pwa-dialog{width:min(100%,390px);background:#fff;color:#17211b;border-radius:18px;padding:25px;box-shadow:0 24px 70px rgba(0,0,0,.24);text-align:center}.ws-pwa-logo{width:64px;height:64px;object-fit:cover;border-radius:16px;background:#fff;margin:0 auto 15px}.ws-pwa-dialog h2{font-size:19px;line-height:1.35;margin:0 0 9px}.ws-pwa-dialog p{font-size:13px;line-height:1.6;color:#64748b;margin:0 0 20px}.ws-pwa-actions{display:flex;gap:10px}.ws-pwa-actions button{min-height:44px;flex:1;border-radius:10px;padding:0 14px;font:600 13px inherit;cursor:pointer}.ws-pwa-install{border:0;background:#12813b;color:#fff}.ws-pwa-later{border:1px solid #dbe3dd;background:#fff;color:#475569}";
    document.head.appendChild(style);
    overlay=document.createElement("div");overlay.className="ws-pwa-overlay";
    overlay.innerHTML='<section class="ws-pwa-dialog" role="dialog" aria-modal="true" aria-labelledby="wsPwaTitle"><img class="ws-pwa-logo" src="icons/icon-192.png" alt="WEB STORE"><h2 id="wsPwaTitle">Installer l’application sur votre appareil</h2><p>Installez WEB STORE pour y accéder plus facilement depuis votre écran d’accueil.</p><div class="ws-pwa-actions"><button type="button" class="ws-pwa-later">Plutard</button><button type="button" class="ws-pwa-install">Installer</button></div></section>';
    document.body.appendChild(overlay);
    overlay.querySelector(".ws-pwa-later").addEventListener("click",close);
    overlay.querySelector(".ws-pwa-install").addEventListener("click",async()=>{
      const button=overlay.querySelector(".ws-pwa-install");button.disabled=true;
      try{await installEvent.prompt();const choice=await installEvent.userChoice;if(choice&&choice.outcome==="accepted")close();else close();installEvent=null;}
      catch(_){button.disabled=false;}
    });
  }
  window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();installEvent=event;show();});
  window.addEventListener("appinstalled",()=>{installEvent=null;close();});
  if("serviceWorker"in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js",{updateViaCache:"none"}).catch(()=>{}));}
  if(installed())close();
  // Invitation non intrusive aux notifications, pour visiteurs et applications installées.
  function initPushInvitation(){
    if(!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return;
    if(Notification.permission==="granted" || Notification.permission==="denied") return;
    try{ if(Number(localStorage.getItem("ws_push_invite_snooze")||0)>Date.now()) return; }catch(_){}
    const box=document.createElement("aside");
    box.className="ws-push-invite";
    box.innerHTML='<div><strong>Restez informé avec WEB STORE</strong><p>Recevez les nouveautés et annonces importantes.</p></div><div class="ws-push-actions"><button type="button" class="ws-push-later">Plus tard</button><button type="button" class="ws-push-enable">Activer</button></div>';
    const style=document.createElement("style");
    style.textContent=".ws-push-invite{position:fixed;z-index:99990;left:14px;right:14px;bottom:82px;max-width:460px;margin:auto;padding:16px;background:#fff;color:#17211b;border:1px solid #e2e8f0;border-radius:14px;box-shadow:0 12px 38px #0002;font:14px Arial,sans-serif}.ws-push-invite p{margin:5px 0 12px;color:#64748b;font-size:12px;line-height:1.45}.ws-push-actions{display:flex;justify-content:flex-end;gap:8px}.ws-push-actions button{border-radius:8px;padding:10px 14px;font-weight:600;border:1px solid #dbe3dd;background:#fff;color:#334155}.ws-push-actions .ws-push-enable{background:#12813b;color:#fff;border-color:#12813b}";
    document.head.appendChild(style);document.body.appendChild(box);
    const close=()=>box.remove();
    box.querySelector(".ws-push-later").addEventListener("click",()=>{try{localStorage.setItem("ws_push_invite_snooze",String(Date.now()+7*86400000));}catch(_){}close();});
    box.querySelector(".ws-push-enable").addEventListener("click",async()=>{
      const button=box.querySelector(".ws-push-enable");button.disabled=true;
      try{
        const permission=await Notification.requestPermission();
        if(permission!=="granted"){close();return;}
        const api=(window.WEBSTORE_API_BASE_URL||"https://web-store-back.onrender.com/api").replace(/\/+$/,"");
        const keyResponse=await fetch(api+"/push/public-key/");
        const keyData=await keyResponse.json();
        const publicKey=keyData&&keyData.data&&keyData.data.public_key;
        if(!keyResponse.ok||!publicKey) throw new Error("Service push indisponible");
        const registration=await navigator.serviceWorker.ready;
        const toBytes=value=>{const padding="=".repeat((4-value.length%4)%4);const base=(value+padding).replace(/-/g,"+").replace(/_/g,"/");return Uint8Array.from(atob(base),c=>c.charCodeAt(0));};
        let subscriberId=localStorage.getItem("ws_push_subscriber_id");
        if(!subscriberId){subscriberId=crypto.randomUUID?crypto.randomUUID():"ws-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2);localStorage.setItem("ws_push_subscriber_id",subscriberId);}
        let subscription=await registration.pushManager.getSubscription();
        if(!subscription) subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:toBytes(publicKey)});
        const payload=subscription.toJSON();
        const saved=await fetch(api+"/push/subscriptions/",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({app:"user",subscriber_id:subscriberId,endpoint:payload.endpoint,keys:payload.keys})});
        if(!saved.ok) throw new Error("Enregistrement impossible");
        close();
      }catch(_){button.disabled=false;button.textContent="Réessayer";}
    });
  }
  window.addEventListener("load",()=>setTimeout(initPushInvitation,1800));
})();