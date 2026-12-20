(() => {
  'use strict';
  XMeterArt.connectMotion();
  const post=/^\/([a-zA-Z0-9_]+|i\/web)\/status\/(\d{8,22})(?:\/|$)/;
  const send=async m=>{try{return await chrome.runtime.sendMessage(m)}catch{return null}};
  const number=n=>n.toLocaleString('zh-CN');
  const domSeen=new Map();
  let timer, running=false, again=false;
  function schedule(){
    if(timer||document.hidden) return;
    timer=setTimeout(()=>{timer=0;update().catch(()=>{});},120);
  }
  function push(rows,via){
    if(rows.length) send({op:'record',rows,via}).then(schedule);
  }
  chrome.runtime.onMessage?.addListener(m=>{if(m?.op==='xm:changed')schedule()});
  window.addEventListener('message',e=>{
    if(e.source!==window || e.origin!==location.origin || e.data?.type!=='xm:sample:v1') return;
    const {rows,via}=e.data;
    if(Array.isArray(rows) && ['web','card','stream'].includes(via))
      push(rows.slice(0,300).filter(r=>Array.isArray(r)&&/^\d{8,22}$/.test(r[0])&&Number.isSafeInteger(r[1])).map(([i,n,t])=>[String(i),n,t??Date.now()]),via);
  });
  window.dispatchEvent(new Event('xm:ready:v1'));
  function exact(label,stat=false){
    if(!label) return;
    const text=label.trim().replace(/[\u00a0\u202f]/g,' ').replace(/(\d) (?=\d{3}(?:\D|$))/g,'$1,');
    const m=text.match(/(?:^|[\s、，,·])(\d[\d,]*)\s*(?:次\s*(?:观看|查看|瀏覽|浏览|展示|觀看|檢視|表示)|views?\b|impressions?\b|件の表示|查看|浏览量)/i)
      || (stat && text.match(/^(\d[\d,]*)(?:\s*(?:次|次查看|查看|觀看|观看|浏览|瀏覽|Views?))?$/i));
    if(m && /^\d+(?:,\d{3})*$/.test(m[1])){
      const n=Number(m[1].replaceAll(',',''));
      if(XMeter.validCount(n)) return n;
    }
  }
  const own=(a,e)=>e.closest('article')===a&&!a.contains(e.closest('div[role=link]'));
  const findOwn=(a,selector)=>[...a.querySelectorAll(selector)].find(e=>own(a,e));
  function controls(a){
    const inside=e=>own(a,e);
    // No replies, likes or reposts: X may omit both role=group and aria-label.
    const btns=[...a.querySelectorAll('button[aria-label],[data-testid="reply"],[data-testid="like"]')].filter(inside);
    const reply=btns.find(e=>e.getAttribute('data-testid')==='reply'||/回复|回覆|reply|返信/i.test(e.getAttribute('aria-label')||''));
    const like=btns.find(e=>/^(like|unlike)$/.test(e.getAttribute('data-testid'))||/点赞|喜歡|likes?\b|いいね/i.test(e.getAttribute('aria-label')||''));
    if(reply&&like&&reply!==like){
      for(let el=reply.parentElement;el&&el!==a;el=el.parentElement){
        if(el.contains(like)&&!el.querySelector('a[href*="/status/"]:not([href$="/analytics"])'))return el;
      }
    }
    return [...a.querySelectorAll('[role=group]')].find(g=>inside(g)&&g.querySelector('button,[role=checkbox]'));
  }
  function posts(){
    const out=[],rows=[];
    const path=location.pathname;
    const skip=/^\/(?:i\/(?:chat|flow|oauth|account)|messages|settings|login|logout)(\/|$)/.test(path);
    for(const a of document.querySelectorAll('article')){
      if(skip){cleanup(a);continue;}
      const links=[...a.querySelectorAll('a[href*="/status/"]')].filter(l=>
        own(a,l)&&l.origin===location.origin&&post.test(l.pathname));
      const time=links.find(l=>l.querySelector('time'));
      const stat=links.find(l=>/\/analytics\/?$/.test(l.pathname));
      const link=time||stat||links.find(l=>/\/status\/\d+\/?$/.test(l.pathname))||links[0];
      const id=link?.pathname.match(post)?.[2];
      if(!id&&(!a.matches('[data-testid="tweet"]')||!findOwn(a,'time,[data-testid="tweetText"]'))) {
        cleanup(a);continue;
      }
      const key=id||'pending';
      if(a.dataset.xmId!==key){
        cleanup(a); a.dataset.xmId=key;
      }
      const group=controls(a);
      const nativeViews=stat&&stat.pathname.match(post)?.[2]===id?stat:null;
      // React can replace the time link one frame before the action bar.
      // X can update the text and its accessible label in separate frames.
      // A stale exact label must not hide a newer exact number on the same post.
      const readings=stat&&!nativeViews?[]:[
        exact(nativeViews?.getAttribute('aria-label'),true),exact(nativeViews?.getAttribute('title'),true),
        exact(group?.getAttribute('aria-label')),exact(nativeViews?.textContent,true)
      ].filter(XMeter.validCount);
      const views=readings.length?Math.max(...readings):undefined;
      if(id&&XMeter.validCount(views)&&views!==domSeen.get(id)){
        domSeen.set(id,views);rows.push([id,views,Date.now()]);
        if(domSeen.size>1500) domSeen.delete(domSeen.keys().next().value);
      }
      const b=a.getBoundingClientRect();
      out.push({id,key,a,group,time,nativeViews,
        live:b.top<innerHeight && b.bottom>0 && b.width>0});
    }
    push(rows,'dom');
    return out;
  }
  function darkPage(){
    const bg=getComputedStyle(document.body||document.documentElement).backgroundColor.match(/[\d.]+/g);
    if(bg&&bg.length>=3&&bg[3]!=='0')return +bg[0]*.21+bg[1]*.72+bg[2]*.07<135;
    return !!window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  }
  const cleanup=a=>{
    delete a.dataset.xmId;
    a.querySelectorAll('.xm-line').forEach(x=>{if(own(a,x))x.remove()});
    a.querySelectorAll('a[data-xm-reach]').forEach(x=>{if(own(a,x))XMeterArt.showTotal(x,null,false,true)});
  };
  let detailBox;
  function hideTip(){detailBox?.remove();detailBox=null;}
  document.addEventListener('pointerdown',e=>{if(detailBox&&!e.target.closest?.('.xm-line,.xm-details'))hideTip()},true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')hideTip()});
  window.addEventListener('scroll',hideTip,{passive:true,capture:true});
  window.addEventListener('resize',()=>{hideTip();schedule()});
  function control(cls){
    const button=document.createElement('span');
    button.className='xm-line '+cls;button.setAttribute('role','button');button.tabIndex=0;
    button.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){e.stopPropagation();e.preventDefault();button.click();}
    });
    button.addEventListener('click',e=>{
      e.stopPropagation();e.preventDefault();
      if(detailBox?.anchor===button){hideTip();return;}
      hideTip();
      const box=document.createElement('div');
      box.className='xm-details';box.anchor=button;box.textContent=button.title;
      document.body.append(box);detailBox=box;
      const r=button.getBoundingClientRect();
      box.style.left=Math.max(8,Math.min(innerWidth-box.offsetWidth-8,r.right-box.offsetWidth+8))+'px';
      box.style.top=(r.bottom+10+box.offsetHeight<innerHeight?r.bottom+7:Math.max(8,r.top-box.offsetHeight-7))+'px';
    });
    return button;
  }
  function dock(p,badge,views,hasData){
    const {a,group:g}=p;
    const menu=[...a.querySelectorAll('button[aria-label],[data-testid="caret"]')].find(el=>
      own(a,el) && !g?.contains(el) &&
      (/^(更多|更多选项|更多選項|more|more options|さらに表示|더 보기|plus|mehr|más)$/i.test(el.getAttribute('aria-label')||'')||el.getAttribute('data-testid')==='caret'));
    let actions=null, native=menu;
    for(let k=0;native&&k<4;k++){
      const row=native.parentElement;
      if(!row||row===a||(p.time&&row.contains(p.time))||row.closest('button,a'))break;
      const style=getComputedStyle(row);
      if(style.display.includes('flex')&&style.flexDirection==='row'&&!row.querySelector('a[href*="/status/"]')){
        actions=row;break;
      }
      native=row;
    }
    if(!actions){
      native=null;
      const parent=p.time?.parentElement;
      if(parent&&parent!==a&&!parent.closest('a,button')&&parent!==g) actions=parent;
      else if(g){actions=g.parentElement;native=g;}
      else actions=a;
    }
    if(badge.parentElement!==actions || (native&&badge.nextSibling!==native))actions.insertBefore(badge,native);
    const cardWidth=a.getBoundingClientRect().width;
    badge.classList.toggle('xm-small',cardWidth<455);
    if(p.nativeViews){
      const nativeBadge=p.nativeViews.querySelector(':scope > .xm-native');
      const narrow=cardWidth<500||!!(g?.contains(p.nativeViews)&&g.getBoundingClientRect().width<440);
      nativeBadge?.classList.toggle('xm-small',narrow);
    }
    if(!g||p.nativeViews||!hasData){
      views?.remove();
      return;
    }
    const cells=[...g.children].filter(e=>!e.classList.contains('xm-line'));
    const like=cells.find(x=>[x,...x.querySelectorAll('[aria-label],[data-testid]')].some(e=>/点赞|喜歡|喜爱|likes?\b|いいね|좋아요/i.test(e.getAttribute('aria-label')||'')||/^(like|unlike)$/.test(e.getAttribute('data-testid'))));
    const after=like?cells[cells.indexOf(like)+1]:cells.find(x=>x.querySelector('[aria-label*="书签"],[aria-label*="Bookmark"]'));
    const width=g.getBoundingClientRect().width;
    const free=width-cells.reduce((sum,e)=>sum+(getComputedStyle(e).flexGrow==='0'?e.getBoundingClientRect().width:Math.min(e.getBoundingClientRect().width,Math.max(56,e.querySelector('button')?.scrollWidth||0))),0);
    const headerOnly=free<76||!after;
    badge.classList.toggle('xm-small',width<395||headerOnly);
    views.classList.toggle('xm-small',free<123||width<440||headerOnly);
    views.classList.toggle('xm-top',headerOnly);
    const target=headerOnly?actions:g, before=headerOnly?badge:after;
    if(views.parentElement!==target||views.nextSibling!==before)target.insertBefore(views,before);
  }
  function paint(p,v,dark){
    const {a}=p;
    const badge=findOwn(a,'.xm-speed')||control('xm-speed');
    const views=findOwn(a,'.xm-views')||(!p.nativeViews && p.group && v ? control('xm-views xm-total') : null);
    const info=p.id?XMeter.display(p.id,v,Date.now())
      :{kind:'empty',label:'待识别',lines:['尚未找到这条帖子的链接，暂不计算流速']};
    const {kind,rate,lines}=info;
    let tip=lines.join('\n');
    if(v){
      const idx=XMeterArt.reachBand(v.n);
      const tone=XMeterArt.totals[idx],range=XMeterArt.reachRange(idx);
      tip='累计浏览  '+number(v.n)+' 次   ·   '+tone+' '+range+'\n'+tip;
    }
    const idx=XMeterArt.speedBand(rate);
    if(idx>=0)tip+='\n'+(kind==='avg'?'均速':'流速')+'档位  '+XMeterArt.names[idx]+' · '+XMeterArt.speedRange(idx)+' 次/小时';
    const visible=p.live&&!document.hidden;
    XMeterArt.showSpeed(badge,info,visible,dark);
    if(views)XMeterArt.showTotal(views,v?.n,!!dark,false,visible,info);
    for(const old of a.querySelectorAll('a[data-xm-reach]')){
      if(own(a,old)&&old!==p.nativeViews)XMeterArt.showTotal(old,null,false,true);
    }
    if(p.nativeViews)XMeterArt.showTotal(p.nativeViews,v?.n,!!dark,true,visible,info);
    for(const el of [views,badge]){
      if(!el)continue;
      el.classList.toggle('xm-dark',!!dark);
      if(el.title!==tip){if(detailBox?.anchor===el)detailBox.textContent=tip;el.title=tip;el.setAttribute('aria-label',tip.replaceAll('\n','，'));}
    }
    dock(p,badge,views,!!v);
  }
  async function update(){
    if(document.hidden||!chrome.runtime.id) return;
    if(running){again=true;return;}
    running=true;
    try{
      const cards=posts();
      if(detailBox&&!detailBox.anchor.isConnected)hideTip();
      if(!cards.length) return;
      const ids=cards.filter(c=>c.id).sort((a,b)=>Number(b.live)-Number(a.live)).map(c=>c.id);
      const result=ids.length?await send({op:'get',ids}):{items:{}};
      if(!result) return;
      const dark=darkPage();
      for(const c of cards){
        if(!c.a.isConnected||c.a.dataset.xmId!==c.key||c.group?.isConnected===false)continue;
        if(c.time&&(!c.time.isConnected||c.time.pathname.match(post)?.[2]!==c.id))continue;
        try {paint(c,result.items[c.id],dark)}
        catch(e){ console.warn('X Meter display:',e.name); }
      }
      if(cards.some(c=>c.live&&c.id&&!result.items[c.id])) scan();
    }finally{running=false;if(again){again=false;schedule();}}
  }
  let lastScan=0;
  function scan(){
    if(document.hidden||Date.now()-lastScan<1000)return;
    lastScan=Date.now();
    window.dispatchEvent(new Event('xm:scan:v1'));
  }
  new MutationObserver(m=>{
    if(m.some(r=>{
      const el=r.target.nodeType===1?r.target:r.target.parentElement;
      if(!el||el.closest('.xm-line,.xm-details'))return false;
      if(r.type==='attributes')return r.attributeName==='title'?el.matches('a[href*="/analytics"]'):!!el.closest('article');
      if([...r.removedNodes].some(n=>n.nodeType===1&&n.matches('.xm-speed')&&!n.isConnected))return true;
      if(el.closest('a[href*="/analytics"]'))return !r.addedNodes.length||[...r.addedNodes].some(n=>!n.classList?.contains('xm-native'));
      return [...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&!n.matches('.xm-line,.xm-details')&&
        (el.closest('article')||n.matches('article')||n.querySelector('article')));
    })) schedule();
  }).observe(document,{childList:true,subtree:true,attributes:true,characterData:true,attributeFilter:['href','aria-label','title']});
  function resume(){scan();schedule()}
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)document.querySelectorAll('article .xm-line').forEach(el=>el.classList.add('xm-paused'));
    else resume();
  });
  window.addEventListener('pageshow',resume);
  for(const delay of [800,2000,4200])setTimeout(schedule,delay);
  window.addEventListener('focus',resume);
  window.addEventListener('popstate',schedule);
  window.navigation?.addEventListener('navigatesuccess',schedule);
  window.addEventListener('scroll',schedule,{passive:true});
  setInterval(()=>{if(chrome.runtime.id&&!document.hidden){scan();schedule();}},4000);
  schedule();
})();
