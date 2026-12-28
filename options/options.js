const endpoint=document.getElementById("endpoint"),status=document.getElementById("status"),authStatus=document.getElementById("auth-status");
chrome.storage.local.get({backendEndpoint:"",authToken:"",accountEmail:""},s=>{endpoint.value=s.backendEndpoint;authStatus.textContent=s.authToken?"Connecté : "+s.accountEmail:"Vous n’êtes pas connecté."});
document.getElementById("save").addEventListener("click",async()=>{const value=endpoint.value.trim();let origin="";if(value){try{const u=new URL(value);if(u.protocol!=="https:"&&!(u.protocol==="http:"&&(u.hostname==="localhost"||u.hostname==="127.0.0.1")))throw Error();origin=u.origin}catch{status.textContent="Veuillez saisir une URL HTTPS valide (HTTP autorisé uniquement sur localhost).";return}}
if(origin){try{const granted=await chrome.permissions.request({origins:[origin+"/*"]});if(!granted){status.textContent="Autorisation refusée. URL non enregistrée.";return}}catch(e){status.textContent="Demande d’autorisation impossible : "+e.message;return}}
chrome.storage.local.set({backendEndpoint:value},()=>{status.textContent="URL enregistrée. Vérifiez que le backend est déployé.";});});
async function auth(mode){const base=endpoint.value.trim().replace(/\/+$/,"");if(!base){authStatus.textContent="Configurez d’abord l’URL du backend.";return}const email=document.getElementById("email").value.trim().toLowerCase(),password=document.getElementById("password").value;if(!email||password.length<10){authStatus.textContent="Email valide et mot de passe de 10 caractères minimum requis.";return}const button=document.getElementById(mode);button.disabled=true;try{const response=await fetch(base+"/v1/auth/"+mode,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data.error==="email_not_verified"?"Vérifiez d’abord votre adresse email.":data.error==="email_already_registered"?"Cet email est déjà enregistré.":data.error==="invalid_credentials"?"Email ou mot de passe incorrect.":"Erreur de connexion HTTP "+response.status);if(data.verification_required){authStatus.textContent="Compte créé. Ouvrez le lien reçu par email, puis connectez-vous.";return}if(!data.token)throw Error("Réponse de connexion invalide.");await chrome.storage.local.set({authToken:data.token,accountEmail:data.user.email,accountPlan:data.user.plan});authStatus.textContent="Connecté : "+data.user.email+" · offre "+data.user.plan;}catch(e){authStatus.textContent=e.message||"Connexion échouée."}finally{button.disabled=false}}
document.getElementById("register").addEventListener("click",()=>auth("register"));document.getElementById("login").addEventListener("click",()=>auth("login"));
document.getElementById("logout").addEventListener("click",async()=>{await chrome.storage.local.remove(["authToken","accountEmail","accountPlan"]);authStatus.textContent="Déconnecté localement."});

const field = id => document.getElementById(id);
chrome.storage.local.get({ sheetWebhook: "", airtable: {} }, ({ sheetWebhook, airtable }) => {
  field("sheet").value = sheetWebhook;
  field("at-token").value = airtable.token || "";
  field("at-base").value = airtable.base || "";
  field("at-table").value = airtable.table || "";
});
field("save-exports").addEventListener("click", () => {
  const sheetWebhook = field("sheet").value.trim();
  if (sheetWebhook && !/^https:\/\//i.test(sheetWebhook)) { field("export-status").textContent = "Le webhook doit utiliser HTTPS."; return; }
  const airtable = { token: field("at-token").value.trim(), base: field("at-base").value.trim(), table: field("at-table").value.trim() };
  chrome.storage.local.set({ sheetWebhook, airtable }, () => { field("export-status").textContent = "Enregistré sur cet appareil."; });
});
