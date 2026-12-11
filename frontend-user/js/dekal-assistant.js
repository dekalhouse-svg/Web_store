(() => {
  "use strict";
  if (window.__dekalAssistantLoaded) return;
  window.__dekalAssistantLoaded = true;
  const API = "https://dekal-ia.onrender.com/api/guest-chat";
  const SITE_ROOT = new URL("../", document.currentScript.src);
  const KEY = "dekal_ia_webstore_chat_v1";
  const icon = (name) => {
    const paths = {
      sparkles: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/>',
      close: '<path d="m6 6 12 12M18 6 6 18"/>',
      send: '<path d="M22 2 11 13"/><path d="m22 2-7 20-4-9-9-4Z"/>',
      plus: '<path d="M12 5v14M5 12h14"/>'
    };
    return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(paths[name]||"")+'</svg>';
  };
  const style = document.createElement("style");
  style.textContent = `
    #dekalAssistantRoot{--da-green:#12813b;--da-line:#e1e8e3;--da-text:#17231a;--da-muted:#718078;font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;color:var(--da-text)}
    #dekalAssistantToggle{position:fixed;right:20px;bottom:calc(88px + env(safe-area-inset-bottom));z-index:9990;width:56px;height:56px;border:0;border-radius:50%;background:var(--da-green);color:#fff;display:grid;place-items:center;box-shadow:0 5px 20px #123a2340;cursor:pointer}
    #dekalAssistantToggle svg{width:25px;height:25px}
    #dekalAssistantPanel{position:fixed;right:20px;bottom:calc(154px + env(safe-area-inset-bottom));z-index:9991;width:min(390px,calc(100vw - 28px));height:min(590px,calc(100dvh - 190px));min-height:350px;background:#fff;border:1px solid var(--da-line);border-radius:18px;box-shadow:0 14px 50px #14251b30;display:none;overflow:hidden;flex-direction:column}
    #dekalAssistantPanel.da-open{display:flex}
    #dekalAssistantPanel *{box-sizing:border-box}
    .da-head{height:62px;flex:0 0 62px;display:flex;align-items:center;justify-content:space-between;padding:0 15px;border-bottom:1px solid var(--da-line);background:#fff}
    .da-brand{display:flex;align-items:center;gap:10px;min-width:0}.da-mark{width:35px;height:35px;border-radius:11px;background:var(--da-green);color:#fff;display:grid;place-items:center;font-weight:800;font-size:13px}.da-title{font-size:14px;font-weight:750}.da-subtitle{font-size:11px;color:var(--da-muted);margin-top:2px}
    .da-head-actions{display:flex;gap:6px}.da-icon-btn{width:34px;height:34px;border:0;border-radius:9px;background:transparent;color:#46534b;display:grid;place-items:center;cursor:pointer}.da-icon-btn:hover{background:#f1f5f2}.da-icon-btn svg{width:19px;height:19px}
    .da-messages{flex:1;min-height:0;overflow:auto;padding:16px 13px;display:flex;flex-direction:column;gap:13px;background:#fbfcfb}
    .da-msg{max-width:88%;font-size:13px;line-height:1.6;white-space:normal;overflow-wrap:anywhere;padding:10px 12px;border-radius:14px}.da-msg p{margin:0 0 8px}.da-msg p:last-child{margin-bottom:0}.da-msg strong{font-weight:750}.da-msg ul,.da-msg ol{margin:5px 0;padding-left:21px}.da-msg li{margin:3px 0}.da-msg code{font:12px ui-monospace,monospace;background:#f0f3f1;padding:2px 4px;border-radius:4px}.da-msg pre{white-space:pre-wrap;background:#f3f5f4;padding:9px;border-radius:8px;overflow:auto}.da-msg a{color:#08783a;text-decoration:underline}
    .da-msg.user{align-self:flex-end;background:#e8f3eb;border:1px solid #d9e9dd;border-bottom-right-radius:4px}
    .da-msg.assistant{align-self:flex-start;background:#fff;border:1px solid var(--da-line);border-bottom-left-radius:4px}
    .da-msg.error{align-self:center;max-width:100%;color:#a32929;background:#fff4f4;border:1px solid #f2dada}
    .da-typing{color:var(--da-muted);font-size:12px;padding:0 3px}
    .da-composer{padding:10px 11px 11px;border-top:1px solid var(--da-line);background:#fff}
    .da-input-wrap{display:flex;align-items:flex-end;gap:7px;border:1px solid #d8e1db;border-radius:14px;padding:7px;background:#fff}
    .da-input-wrap:focus-within{border-color:var(--da-green);box-shadow:0 0 0 2px #12813b18}
    #daPrompt{flex:1;min-width:0;max-height:110px;resize:none;border:0;outline:0;padding:7px 5px;font:13px/1.45 inherit;color:var(--da-text);background:transparent}
    #daPrompt::placeholder{color:#929c95}
    #daSend{width:36px;height:36px;flex:0 0 36px;border:0;border-radius:11px;background:var(--da-green);color:#fff;display:grid;place-items:center;cursor:pointer}
    #daSend:disabled{opacity:.45;cursor:default}#daSend svg{width:18px;height:18px}
    .da-disclaimer{text-align:center;font-size:10px;line-height:1.4;color:#8b968e;margin:8px 4px 0}
    @media(max-width:600px){#dekalAssistantToggle{right:15px;bottom:calc(82px + env(safe-area-inset-bottom));width:52px;height:52px}#dekalAssistantPanel{right:8px;left:8px;bottom:calc(142px + env(safe-area-inset-bottom));width:auto;height:min(68dvh,600px);min-height:330px;border-radius:16px}}
  `;
  document.head.appendChild(style);
  const root = document.createElement("div");
  root.id = "dekalAssistantRoot";
  root.innerHTML = `
    <button id="dekalAssistantToggle" type="button" aria-label="Ouvrir DEKAL IA" aria-expanded="false">${icon("sparkles")}</button>
    <section id="dekalAssistantPanel" role="dialog" aria-label="Assistant DEKAL IA" aria-modal="false">
      <header class="da-head"><div class="da-brand"><div class="da-mark">D</div><div><div class="da-title">DEKAL IA</div><div class="da-subtitle">Assistant de WEB STORE</div></div></div>
      <div class="da-head-actions"><button class="da-icon-btn" id="daNew" type="button" aria-label="Nouvelle discussion" title="Nouvelle discussion">${icon("plus")}</button><button class="da-icon-btn" id="daClose" type="button" aria-label="Fermer">${icon("close")}</button></div></header>
      <div class="da-messages" id="daMessages" aria-live="polite"></div>
      <form class="da-composer" id="daForm"><div class="da-input-wrap"><textarea id="daPrompt" rows="1" maxlength="12000" placeholder="Demander à DEKAL IA…" aria-label="Votre message"></textarea><button id="daSend" type="submit" aria-label="Envoyer">${icon("send")}</button></div><p class="da-disclaimer">Les messages sont traités par DEKAL IA et peuvent être transmis à son fournisseur d’IA.</p></form>
    </section>`;
  document.body.appendChild(root);
  const panel=root.querySelector("#dekalAssistantPanel"),toggle=root.querySelector("#dekalAssistantToggle"),messages=root.querySelector("#daMessages"),prompt=root.querySelector("#daPrompt"),sendBtn=root.querySelector("#daSend");
  let history=[];
  try{const saved=JSON.parse(localStorage.getItem(KEY)||"[]");if(Array.isArray(saved))history=saved.filter(m=>m&&["user","assistant"].includes(m.role)&&typeof m.content==="string").slice(-20)}catch(_){}
  const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(history.slice(-20)))}catch(_){}};
  const renderMarkdown = (source) => {
    const esc = s => s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
    const inline = s => esc(s)
      .replace(/`([^`]+)`/g,"<code>$1</code>")
      .replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>")
      .replace(/__(.+?)__/g,"<strong>$1</strong>")
      .replace(/\*(?!\s)(.+?)(?<!\s)\*/g,"<em>$1</em>")
      .replace(/_(?!\s)(.+?)(?<!\s)_/g,"<em>$1</em>")
      .replace(/\[(.+?)\]\((https?:\/\/[^\s)]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    return source.split(/\n/).map(line => {
      const t=line.trim();
      if(!t)return "";
      if(/^[-*•]\s+/.test(t))return "<div>• "+inline(t.replace(/^[-*•]\s+/,""))+"</div>";
      if(/^\d+[.)]\s+/.test(t))return "<div>"+inline(t)+"</div>";
      if(/^#{1,3}\s/.test(t))return "<p><strong>"+inline(t.replace(/^#{1,3}\s/,""))+"</strong></p>";
      if(/^---+$/.test(t))return "<hr>";
      return "<p>"+inline(t)+"</p>";
    }).join("");
  };
  const addMessage=(role,text,extra="")=>{const el=document.createElement("div");el.className="da-msg "+role+(extra?" "+extra:"");if(role==="assistant"&&!extra)el.innerHTML=renderMarkdown(text);else el.textContent=text;messages.appendChild(el);messages.scrollTop=messages.scrollHeight;return el};
  const welcome=()=>{if(!history.length)addMessage("assistant","Bonjour ! Je suis DEKAL IA, l’assistant intégré à WEB STORE. Comment puis-je vous aider ?")};
  history.forEach(m=>addMessage(m.role,m.content));welcome();if(location.pathname.endsWith("/dekal-ia.html")){panel.classList.add("da-open");toggle.setAttribute("aria-expanded","true")}
  const open=()=>{panel.classList.add("da-open");toggle.setAttribute("aria-expanded","true");prompt.focus()};
  const close=()=>{panel.classList.remove("da-open");toggle.setAttribute("aria-expanded","false")};
  toggle.addEventListener("click",()=>{window.location.href=new URL("dekal-ia.html",SITE_ROOT).href});
  root.querySelector("#daClose").addEventListener("click",close);
  root.querySelector("#daNew").addEventListener("click",()=>{history=[];persist();messages.replaceChildren();welcome();prompt.focus()});
  root.querySelector("#daForm").addEventListener("submit",async e=>{
    e.preventDefault();const text=prompt.value.trim();if(!text||sendBtn.disabled)return;
    history.push({role:"user",content:text});history=history.slice(-20);persist();addMessage("user",text);prompt.value="";prompt.style.height="auto";sendBtn.disabled=true;
    const typing=addMessage("assistant","DEKAL IA réfléchit…","da-typing");
    try{
      const response=await fetch(API,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:history})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||"DEKAL IA est momentanément indisponible.");
      const reply=String(data.reply||"Je n’ai pas reçu de réponse.");
      typing.remove();history.push({role:"assistant",content:reply});history=history.slice(-20);persist();addMessage("assistant",reply);
    }catch(err){typing.remove();addMessage("error",err.message||"Connexion impossible. Réessayez.");history.pop();persist()}
    finally{sendBtn.disabled=false;prompt.focus()}
  });
  prompt.addEventListener("input",()=>{prompt.style.height="auto";prompt.style.height=Math.min(prompt.scrollHeight,110)+"px"});
  prompt.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();root.querySelector("#daForm").requestSubmit()}});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&panel.classList.contains("da-open"))close()});
})();