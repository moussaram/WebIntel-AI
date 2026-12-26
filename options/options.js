const endpoint=document.getElementById("endpoint"),status=document.getElementById("status");
chrome.storage.local.get({backendEndpoint:""},s=>endpoint.value=s.backendEndpoint);
document.getElementById("save").addEventListener("click",async()=>{
 const value=endpoint.value.trim();let origin="";
 if(value){try{const u=new URL(value);if(u.protocol!=="https:")throw Error();origin=u.origin}catch{status.textContent="Veuillez saisir une URL HTTPS valide.";return}}
 if(origin){try{const granted=await chrome.permissions.request({origins:[origin+"/*"]});if(!granted){status.textContent="Autorisation d’accès à ce domaine refusée. Endpoint non enregistré.";return}}catch(e){status.textContent="Impossible de demander l’autorisation : "+e.message;return}}
 chrome.storage.local.set({backendEndpoint:value},()=>{status.textContent="Configuration enregistrée localement. Les routes IA doivent être déployées sur le backend.";});
});