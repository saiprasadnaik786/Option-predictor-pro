const tabs=[...document.querySelectorAll(".tab")];
let current="NIFTY";
tabs.forEach(t=>t.addEventListener("click",()=>{tabs.forEach(x=>x.classList.remove("active"));t.classList.add("active");current=t.dataset.symbol;document.getElementById("selectedSymbol").textContent=current;}));
let installPrompt;
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;const b=document.getElementById("installBtn");b.hidden=false;b.onclick=async()=>{installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;b.hidden=true;}});
if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));}
document.getElementById("notifyBtn").addEventListener("click",async()=>{
  if(!("Notification" in window)){alert("या Browser मध्ये Notifications उपलब्ध नाहीत.");return;}
  const p=await Notification.requestPermission();
  alert(p==="granted"?"Notifications permission मिळाली. Live alerts साठी backend जोडणे बाकी आहे.":"Notifications परवानगी मिळाली नाही.");
});
