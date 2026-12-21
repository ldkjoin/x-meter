'use strict';
// Page-only mode. The worker never contacts X or accepts credentials.
importScripts('meter.js');
const store=chrome.storage.session;
// Versioned, independent per-post session entries. Avoid rewriting a full
// hour of history for every other post when just one counter updates.
const prefix='xm180:';
const watchers=new Map();
let data;
let queue=Promise.resolve();

function info() {
  const now=Date.now(), dates=Object.values(data).map(a=>a.at(-1).t);
  return {count:dates.length, recent:dates.filter(t=>now-t<60000).length, latest:Math.max(0,...dates)};
}
function pack(rows){
  // Only the latest source is used for confidence checks and shown in the UI.
  const first=rows[0], out=[first.t,first.n,rows.at(-1).src];
  for(let i=1;i<rows.length;i++)out.push(rows[i].t-first.t,rows[i].n-first.n);
  return JSON.stringify(out);
}
function unpack(text){
  const [t,n,src,...pairs]=JSON.parse(text);
  if(!Number.isSafeInteger(t)||!XMeter.validCount(n)||pairs.length%2)return;
  const a=[{t,n}];
  for(let i=0;i<pairs.length;i+=2){
    const next={t:t+pairs[i],n:n+pairs[i+1]};
    if(!Number.isSafeInteger(next.t)||next.t<=a.at(-1).t||!XMeter.validCount(next.n)||next.n<a.at(-1).n)return;
    a.push(next);
  }
  a.at(-1).src=src;
  return a;
}
async function restore(){
  const saved=await store.get(null), remove=[];
  data={};
  for(const [key,value] of Object.entries(saved)){
    if(key==='meter'){remove.push(key);continue;}
    if(!key.startsWith(prefix))continue;
    const id=key.slice(prefix.length);
    try{
      const rows=unpack(value);
      if(XMeter.validId(id)&&rows){data[id]=rows;continue;}
    }catch{}
    remove.push(key);
  }
  if(remove.length)await store.remove(remove);
}
async function save(changed){
  const ids=Object.keys(data);
  if(ids.length>1200){
    ids.sort((a,b)=>data[b].at(-1).t-data[a].at(-1).t);
    const removed=ids.slice(1000);
    for(const id of removed){delete data[id];changed.delete(id);}
    await store.remove(removed.map(id=>prefix+id));
  }
  const patch={};
  for(const id of changed)patch[prefix+id]=pack(data[id]);
  if(changed.size)await store.set(patch);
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
  if(!data)await restore();
  if(sender.url===chrome.runtime.getURL('popup.html')) {
    if(m.op==='reset'){
      const keys=Object.keys(data).map(id=>prefix+id);
      if(keys.length)await store.remove(keys);
      data={};notify(null);
    }
    return info();
  }
  if(!sender.tab||sender.frameId!==0||!sender.url?.startsWith('https://x.com/'))return;
  if(m.op==='record'&&['dom','label','web','card','stream'].includes(m.via)&&Array.isArray(m.rows)) {
    const changed=new Set(), now=Date.now();
    for(const row of m.rows.slice(0,300)) {
      if(!Array.isArray(row))continue;
      const t=row[2]??now;
      if(!Number.isSafeInteger(t)||t>now||now-t>6*3600000)continue;
      if(XMeter.record(data,row[0],row[1],m.via,t))changed.add(row[0]);
    }
    if(changed.size){await save(changed);notify(changed,sender.tab.id);}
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
