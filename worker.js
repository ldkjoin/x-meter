'use strict';
// Session data is not exposed to content scripts and disappears on browser exit.
const store=chrome.storage.session;
importScripts('meter.js');
const ok=XMeter.validId;
const minute=60000;
const clean=()=>({data:{},poll:{},used:0,next:0,error:''});
let state;
let queue=Promise.resolve();
const record=(...args)=>XMeter.record(state.data,...args);
const summary=id=>XMeter.summary(state.data[id],Date.now());
function info(){
  const now=Date.now();
  const ends=Object.values(state.data).map(a=>a.at(-1).t).filter(t=>now-t<=6*3600000);
  return {count:ends.length,recent:ends.filter(t=>now-t<120000).length,latest:Math.max(0,...ends),active:!!state.token,
    used:state.used,limit:state.limit,interval:state.interval,error:state.error,last:state.last};
}
async function save(){
  const ids=Object.keys(state.data);
  if(ids.length>1200) {
    ids.sort((a,b)=>state.data[b].at(-1).t-state.data[a].at(-1).t);
    ids.slice(1000).forEach(id=>delete state.data[id]);
  }
  for(const [id,t] of Object.entries(state.poll)) if(t<Date.now()-15*minute) delete state.poll[id];
  await store.set({meter:state});
}
async function sample(ids) {
  const now=Date.now();
  if(!state.token||now<state.next||state.used>=state.limit) return;
  ids=ids.filter(id=>now-(state.poll[id]||0)>=state.interval*minute).slice(0,Math.min(8,state.limit-state.used));
  if(!ids.length) return;
  state.next=now+10000;
  state.used+=ids.length;
  ids.forEach(id=>state.poll[id]=now);
  await save();
  try {
    const url='https://api.x.com/2/tweets?ids='+ids.join(',')+'&tweet.fields=public_metrics';
    const r=await fetch(url,{headers:{Authorization:'Bearer '+state.token},credentials:'omit',
      redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
    if(!r.ok){
      state.error='X API 返回 '+r.status;
      if([400,401,402,403].includes(r.status)) {delete state.token;state.error+='，已停止';}
      state.next=now+15*minute;
      return;
    }
    const body=await r.json();
    let count=0;
    for(const row of body.data||[]) {
      const n=row.public_metrics?.impression_count;
      if(ids.includes(row.id)&&Number.isSafeInteger(n)&&n>=0) {record(row.id,n,'api',Date.now());count++;}
    }
    state.last=Date.now();
    state.error=count===ids.length?'':'部分帖子未返回展示量';
  } catch {state.error='请求失败，暂停 15 分钟';state.next=now+15*minute;}
}
async function run(m,sender) {
  state??=(await store.get('meter')).meter||clean();
  if(sender.url===chrome.runtime.getURL('popup.html')){
    if(m.op==='reset') state=clean();
    if(m.op==='stop'){delete state.token;state.error='';}
    if(m.op==='enable' && typeof m.token==='string' && /^[\x21-\x7E]{12,1024}$/.test(m.token)
       && [1,2,5].includes(m.interval)&& [50,200,500].includes(m.limit)) {
      Object.assign(state,{token:m.token,interval:m.interval,limit:m.limit,used:0,poll:{},next:0,error:'',last:null});
    }
    if(m.op!=='status') await save();
    return info();
  }
  if(!sender.tab || sender.frameId!==0 || !sender.url?.startsWith('https://x.com/')) return;
  if(m.op==='record' && ['dom','web','card'].includes(m.via) && Array.isArray(m.rows)) {
    let changed=false;
    const now=Date.now();
    for(const row of m.rows.slice(0,300)) {
      if(!Array.isArray(row)) continue;
      const t=row[2]??now;
      if(!Number.isSafeInteger(t)||t>now||now-t>6*3600000) continue;
      if(record(row[0],row[1],m.via,t)) changed=true;
    }
    if(changed) await save();
    return true;
  }
  if(m.op==='get' && Array.isArray(m.ids)){
    const ids=[...new Set(m.ids.filter(ok))].slice(0,60);
    if(m.live && sender.tab.active && state.token && Date.now()>=state.next && state.used<state.limit){
      const active=await chrome.tabs.get(sender.tab.id);
      if(active.active && !active.discarded) {
        const ahead=state.used;
        await sample(ids.filter(id=>m.live.includes(id)));
        if(ahead!==state.used) await save();
      }
    }
    return {items:Object.fromEntries(ids.map(id=>[id,summary(id)])),active:!!state.token&&state.used<state.limit};
  }
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
  queue=queue.then(()=>run(m,s)).then(reply,()=>reply(null));
  return true;
});
