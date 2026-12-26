// WebIntel AI MV3 service worker. Monitoring is user-opt-in and stored in Chrome local storage.
chrome.runtime.onInstalled.addListener(()=>{console.info("WebIntel AI installed.");ensureWatchAlarm();});
chrome.runtime.onStartup.addListener(()=>ensureWatchAlarm());
async function ensureWatchAlarm(){const{webintelWatches=[]}=await chrome.storage.local.get({webintelWatches:[]});const existing=await chrome.alarms.get("webintel-page-watch");if(webintelWatches.length&&!existing)chrome.alarms.create("webintel-page-watch",{periodInMinutes:60});}}
async function fingerprint(html){const normalized=html.replace(/<script[\s\S]*?<\/script>/gi,"").replace(/<style[\s\S]*?<\/style>/gi,"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").slice(0,500000);const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(normalized));return Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,"0")).join("");}
let watchRunning=false;
chrome.alarms.onAlarm.addListener(async alarm=>{if(alarm.name!=="webintel-page-watch"||watchRunning)return;watchRunning=true;try{
 const data=await chrome.storage.local.get({webintelWatches:[]});const watches=data.webintelWatches||[];const updated=[];
 for(const watch of watches){try{const response=await fetch(watch.url,{credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(20000)});if(!response.ok){updated.push({...watch,lastError:"HTTP "+response.status,checkedAt:new Date().toISOString()});continue}
 const html=await response.text(),hash=await fingerprint(html),changed=hash!==watch.fingerprint;
 if(changed&&watch.fingerprint){chrome.notifications.create("webintel-change-"+Date.now(),{type:"basic",iconUrl:"icons/webintel.svg",title:"WebIntel AI — Page modifiée",message:(watch.title||new URL(watch.url).hostname)+" a changé depuis la dernière vérification.",priority:1});}
 updated.push({...watch,fingerprint:hash,checkedAt:new Date().toISOString(),lastError:null});
 }catch(e){updated.push({...watch,lastError:e.message,checkedAt:new Date().toISOString()});}}
 await chrome.storage.local.set({webintelWatches:updated});if(!updated.length)chrome.alarms.clear("webintel-page-watch");
 }catch(e){console.warn("WebIntel page watch check failed",e.message)}finally{watchRunning=false}});
