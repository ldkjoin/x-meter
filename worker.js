'use strict';
// Page-only mode. The worker never contacts X or accepts credentials.
importScripts('meter.js');
const store=chrome.storage.session;
const watchers=new Map();
let data;
let queue=Promise.resolve();

function info() {
  const now=Date.now(), dates=Object.values(data).map(a=>a.at(-1).t);
  return {count:dates.length, recent:dates.filter(t=>now-t<60000).length, latest:Math.max(0,...dates)};
}
async function save() {
  const ids=Object.keys(data);
  if(ids.length>1200) {
    ids.sort((a,b)=>data[b].at(-1).t-data[a].at(-1).t);
    for(const id of ids.slice(1000))delete data[id];
  }
  await store.set({meter:{data}});
}
// Notify other visible X pages showing the same posts. Send no post data in
// the notification. The normal 4 s check also recovers after worker sleep.
function notify(changed,origin) {
  const now=Date.now();
  for(const [tabId,watch] of watchers) {
    if(now-watch.t>15000){watchers.delete(tabId);continue;}
    if(tabId===origin||changed&&!watch.ids.some(id=>changed.has(id)))continue;
    chrome.tabs.sendMessage(tabId,{op:'xm:changed'},{frameId:0}).catch(()=>watchers.delete(tabId));
  }
}
chrome.tabs.onRemoved?.addListener(id=>watchers.delete(id));
async function run(m,sender) {
  data??=(await store.get('meter')).meter?.data||{};
  if(sender.url===chrome.runtime.getURL('popup.html')) {
    if(m.op==='reset'){data={};await save();notify(null);}
    return info();
  }
  if(!sender.tab||sender.frameId!==0||!sender.url?.startsWith('https://x.com/'))return;
  if(m.op==='record'&&['dom','web','card','stream'].includes(m.via)&&Array.isArray(m.rows)) {
    const changed=new Set(), now=Date.now();
    for(const row of m.rows.slice(0,300)) {
      if(!Array.isArray(row))continue;
      const t=row[2]??now;
      if(!Number.isSafeInteger(t)||t>now||now-t>6*3600000)continue;
      if(XMeter.record(data,row[0],row[1],m.via,t))changed.add(row[0]);
    }
    if(changed.size){await save();notify(changed,sender.tab.id);}
    return true;
  }
  if(m.op==='get'&&Array.isArray(m.ids)) {
    const ids=[...new Set(m.ids.filter(XMeter.validId))].slice(0,300);
    if(Number.isInteger(sender.tab.id))watchers.set(sender.tab.id,{ids,t:Date.now()});
    return {items:Object.fromEntries(ids.map(id=>[id,XMeter.summary(data[id])]))};
  }
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
  queue=queue.then(()=>run(m,s)).then(reply,()=>reply(null));
  return true;
});
