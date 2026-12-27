const API=(import.meta.env.VITE_API_URL||"http://localhost:8787").replace(/\/+$/,"");
const PORTAL=(import.meta.env.VITE_PORTAL_URL||"http://localhost:5173").replace(/\/+$/,"");
const dashboardUrl=PORTAL;
for(const id of ["nav-dashboard","hero-dashboard","bottom-dashboard"])document.getElementById(id).href=dashboardUrl;
document.querySelectorAll(".plan-link").forEach(a=>a.href=dashboardUrl);
const menu=document.getElementById("menu");menu?.addEventListener("click",()=>document.querySelector(".nav nav").classList.toggle("open"));
async function loadPlans(){try{const response=await fetch(API+"/v1/billing/plans",{signal:AbortSignal.timeout(8000)});if(!response.ok)return;const data=await response.json();const plans=data.plans||[];const pro=plans.find(p=>p.name==="pro"),business=plans.find(p=>p.name==="business");if(pro){document.getElementById("pro-price").innerHTML=Number(pro.priceXof).toLocaleString("fr-FR")+" <small>FCFA / 30 jours</small>";document.getElementById("pro-quota").textContent=Number(pro.monthlyRequests).toLocaleString("fr-FR")+" requêtes IA mensuelles";}if(business){document.getElementById("business-price").innerHTML=Number(business.priceXof).toLocaleString("fr-FR")+" <small>FCFA / 30 jours</small>";document.getElementById("business-quota").textContent=Number(business.monthlyRequests).toLocaleString("fr-FR")+" requêtes IA mensuelles";}}catch{}}
loadPlans();