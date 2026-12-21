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
  // Parse a single X counter. A normal space can separate two values, so only
  // accept comma/typographic thousands separators inside a number.
  function exact(label,stat=false){
    if(!label||label.length>1024)return;
    const text=label.trim().replace(/[\u200e\u200f\u2066-\u2069]/g,'')
      .replace(/(\d)[\u00a0\u202f\u2009](?=\d{3}(?:\D|$))/g,'$1,');
    if(/\d\s+\d/.test(text))return;
    const matches=[...text.matchAll(/(?:^|[\s、，·]|(?<!\d),)(\d[\d,]*)\s*(?:次\s*(?:观看|查看|瀏覽|浏览|展示|觀看|檢視|表示)|views?\b|impressions?\b|件の表示|查看|浏览量)/gi)];
    if(matches.length>1)return;
    const raw=matches[0]?.[1]??(stat?text.match(/^(\d[\d,]*)(?:\s*(?:次|觀看|观看|浏览|瀏覽))?$/)?.[1]:null);
    if(!raw||!(/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(raw)))return;
    const n=Number(raw.replaceAll(',',''));
    if(XMeter.validCount(n))return n;
  }
  function counter(link){
    if(!link)return {};
    // textContent flattens animated old/new spans into a fictitious integer.
    // Never concatenate two digit-bearing text nodes, even if they are equal.
    const walker=document.createTreeWalker(link,NodeFilter.SHOW_TEXT);
    let node,raw='',numeric=0;
    while((node=walker.nextNode())){
      const parent=node.parentElement;
      if(parent.closest('.xm-line,.xm-details,svg,script,style,noscript,[hidden],[aria-hidden="true"]'))continue;
      let hidden=false;
      for(let el=parent;el&&el!==link;el=el.parentElement){
        if(el.style.display==='none'||el.style.visibility==='hidden'||el.style.opacity==='0'){hidden=true;break;}
      }
      if(hidden)continue;
      if(/\d/.test(node.data)&&++numeric>1)return {uncertain:true};
      raw+=node.data;
      if(raw.length>1024)return {uncertain:true};
    }
    if(!numeric)return {};
    if(/\d[ \t\n\r]+\d/.test(raw))return {uncertain:true};
    return {n:exact(raw,true)};
  }
  // If a virtualized row gets a new permalink before its controls change,
  // do not attach the previous post's unchanged controls to the new ID.
  const bound=new WeakMap();
  function matchesPost(node,id,signature){
    if(!node)return true;
    const old=bound.get(node);
    if(old&&old.id!==id&&old.signature===signature)return false;
    bound.set(node,{id,signature});
    return true;
  }
  function readCount(id,link,group){
    const body=counter(link);
    const aria=exact(link?.getAttribute('aria-label'),true);
    const title=exact(link?.getAttribute('title'),true);
    const bar=exact(group?.getAttribute('aria-label'));
    if(!matchesPost(link,id,[aria,title,body.n].join('/')))return {uncertain:true};
    const groupCount=matchesPost(group,id,bar)?bar:undefined;
    const labels=[aria,title,groupCount].filter(XMeter.validCount);
    const unique=[...new Set(labels)];
    const text=body.n, previous=domSeen.get(id);
    if(!unique.length)return {...body,via:'dom'};
    // A label belongs to a single post. Require agreement or a clear majority
    // if labels differ. A stable counter may update ahead of an old label.
    const label=unique.length===1?unique[0]:unique.find(v=>v===text||labels.filter(n=>n===v).length>1);
    if(label===undefined)return {uncertain:true};
    if(text===undefined||label===text)return {n:label,via:'label'};
    if(XMeter.separated(label,text)||XMeter.separated(text,label)){
      if(aria===label && (title===label||groupCount===label))return {n:label,via:'label'};
      if(label===previous||text===previous)return {uncertain:true};
      // A single flat numeric text node can also contain a transition.
      if(aria===label && XMeter.separated(label,text))return {n:label,via:'label'};
      return {uncertain:true};
    }
    if((previous===label||previous===text)&&text>label)return {n:text,via:'dom'};
    return {n:label,via:'label'};
  }
  const own=(a,e)=>e.closest('article')===a&&!a.contains(e.closest('div[role=link],[data-testid="quoteTweet"],[data-testid="tweetText"]'));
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
    const out=[],candidates=new Map();
    const path=location.pathname;
    const skip=/^\/(?:i\/(?:chat|flow|oauth|account)|messages|settings|login|logout)(\/|$)/.test(path);
    for(const a of document.querySelectorAll('article')){
      if(skip){cleanup(a);continue;}
      const links=[...a.querySelectorAll('a[href*="/status/"]')].filter(l=>
        own(a,l)&&l.origin===location.origin&&post.test(l.pathname));
      const time=links.find(l=>l.querySelector('time'));
      const stats=links.filter(l=>/\/analytics\/?$/.test(l.pathname));
      const stat=stats[0];
      const direct=links.filter(l=>/\/status\/\d+\/?$/.test(l.pathname));
      const link=time||stat||(direct.length===1?direct[0]:null);
      const id=link?.pathname.match(post)?.[2];
      if(!id&&(!a.matches('[data-testid="tweet"]')||!a.querySelector('time,[data-testid="tweetText"]'))) {
        cleanup(a);continue;
      }
      const key=id||'pending';
      if(a.dataset.xmId!==key){
        cleanup(a); a.dataset.xmId=key;
      }
      const group=controls(a);
      const nativeViews=stats.length===1&&stat.pathname.match(post)?.[2]===id?stat:null;
      const sample=(!id||(stat&&!nativeViews))?{}:readCount(id,nativeViews,group);
      if(XMeter.validCount(sample.n)){
        const earlier=candidates.get(id);
        if(!earlier)candidates.set(id,sample);
        else if(earlier.n!==sample.n)candidates.set(id,{uncertain:true});
      }
      const b=a.getBoundingClientRect();
      out.push({id,key,a,group,time,nativeViews,link,observed:sample.n,uncertain:sample.uncertain,
        live:b.top<innerHeight && b.bottom>0 && b.width>0});
    }
    const batches={dom:[],label:[]};
    for(const [id,reading] of candidates){
      if(reading.uncertain||reading.n===domSeen.get(id))continue;
      domSeen.set(id,reading.n);
      batches[reading.via].push([id,reading.n,Date.now()]);
      if(domSeen.size>1500)domSeen.delete(domSeen.keys().next().value);
    }
    for(const card of out)if(candidates.get(card.id)?.uncertain)card.uncertain=true;
    for(const [via,rows] of Object.entries(batches))push(rows,via);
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
    badge.classList.toggle('xm-small',cardWidth<455||width<395||headerOnly);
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
    if(p.uncertain||(v&&XMeter.validCount(p.observed)&&XMeter.separated(v.n,p.observed))){
      if(!v){info.label='待核实';info.lines=['页面上的浏览量还未稳定，暂不计算流速'];}
      else info.lines.push('页面上的浏览量还未稳定，已保留上次有效读数');
    }
    const {kind,rate,lines}=info;
    let tip=lines.join('\n');
    if(v){
      const idx=XMeterArt.reachBand(v.n);
      const tone=XMeterArt.totals[idx],range=XMeterArt.reachRange(idx);
      tip='累计浏览  '+number(v.n)+' 次   ·   '+tone+' '+range+'\n'+tip;
    }
    const idx=XMeterArt.speedBand(rate);
    if(idx>=0)tip+='\n'+(kind==='avg'?'发布均速':kind==='estimate'?'预估流速':'近 60 分钟流速')+'档位  '+XMeterArt.names[idx]+' · '+XMeterArt.speedRange(idx)+' 次/小时';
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
        if(c.link&&(!c.link.isConnected||c.link.pathname.match(post)?.[2]!==c.id))continue;
        if(c.nativeViews&&(!c.nativeViews.isConnected||c.nativeViews.pathname.match(post)?.[2]!==c.id))continue;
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
  }).observe(document,{childList:true,subtree:true,attributes:true,characterData:true,attributeFilter:['href','aria-label','title','aria-hidden','hidden']});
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
