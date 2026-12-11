
window.WEBSTORE_API_BASE_URL = "https://web-store-back.onrender.com/api";

// DEKAL IA — assistant intégré aux pages WEB STORE.
(()=>{const current=document.currentScript;const script=document.createElement("script");script.src=new URL("dekal-assistant.js",current.src).href;script.defer=true;document.head.appendChild(script)})();
