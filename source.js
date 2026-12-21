// Read only post IDs and public post impressions. Never replay site requests.
(() => {
  'use strict';
  const publicPath = () => !/^\/(?:i\/(?:chat|flow|oauth|account)|messages|settings|login|logout)(\/|$)/.test(location.pathname);
  const valid = x => ['number','string'].includes(typeof x) && /^\d{1,15}$/.test(String(x));
  const idOK = id => typeof id === 'string' && /^\d{8,22}$/.test(id);
  const cache = new Map();
  const nonPost=type=>/User|Media|Video|Photo|Account|Community|Card|Space|Analytics|Advertiser/i.test(type||'');
  function collect(found,id,n) {
    // A single response can contain multiple versions of one post. A large
    // disagreement is not evidence that the larger number is the right one.
    if(!found.has(id)){found.set(id,n);return;}
    const old=found.get(id);
    if(old===null||old===n)return;
    if(Math.abs(old-n)>Math.max(10,Math.min(old,n)*0.1))found.set(id,null);
  }
  function read(obj) {
    if (!obj || typeof obj !== 'object') return;
    const old = obj.legacy;
    if(nonPost(obj.__typename)||obj.media_key||obj.video_info||obj.profile_image_url_https)return;
    const id = obj.rest_id ?? obj.id_str ?? old?.id_str ?? obj.tweetId ?? obj.tweet_id ?? obj.postId ?? obj.id;
    if (!idOK(id))return;
    // Only combine fields from the same post. A surrounding media object may
    // point at a tweet while also having a different ID and a play count.
    if([obj.id_str,old?.id_str,obj.tweetId,obj.tweet_id,obj.postId,obj.id].some(v=>idOK(v)&&v!==id))return;
    if(obj.id===id&&!obj.rest_id&&!obj.id_str&&!old?.id_str&&!obj.tweetId&&!obj.tweet_id&&!obj.postId&&
       !/^(Tweet|Post)$/.test(obj.__typename||'')&&!obj.public_metrics&&!obj.publicMetrics)return;
    const n = [obj.views?.count, obj.viewCountInfo?.viewCount, obj.view_count_info?.view_count, obj.viewCountInfo?.view_count, obj.viewCounts?.count, old?.views?.count, obj.view_count_info?.count, obj.viewCountInfo?.count,
      obj.view_counts?.count, obj.ext_views?.count, old?.ext_views?.count, old?.view_count,
      obj.public_metrics?.impression_count, obj.publicMetrics?.impressionCount,
      obj.viewCount?.count, obj.views?.view_count, obj.views?.viewCount, obj.viewCount, obj.view_count, obj.viewsCount, obj.views].find(valid);
    if (n !== undefined) return [id, Number(n)];
  }
  function emit(rows,via) {
    if (!rows.length) return;
    const now=Date.now();
    rows=rows.map(([id,n,t=now])=>[id,n,t]);
    for (const [id,n,t] of rows) cache.set(id,{n,t});
    while (cache.size>1200) cache.delete(cache.keys().next().value);
    for(let i=0;i<rows.length;i+=300)
      window.postMessage({type:'xm:sample:v1',rows:rows.slice(i,i+300),via},location.origin);
  }
  function parse(data) {
    if (!publicPath()) return;
    const todo=[data], seen=new Set(), found=new Map();
    while(todo.length && seen.size<60000) {
      const it=todo.pop();
      if (!it || typeof it!=='object' || seen.has(it)) continue;
      seen.add(it);
      const row=read(it);
      if(row)collect(found,...row);
      for(const v of Object.values(it)) if(v && typeof v==='object') todo.push(v);
    }
    emit([...found].filter(([,n])=>n!==null), 'web');
  }
  function allowed(url) {
    try {
      const u=new URL(url,location.origin);
      return publicPath() && ['https://x.com','https://api.x.com'].includes(u.origin)
        && /\/(?:graphql|timeline|tweets|statuses|timelines|posts)\//i.test(u.pathname)
        && !/(directmessage|dmconversation|chat|inbox|messages)/i.test(u.pathname);
    } catch {return false;}
  }
  const origFetch=window.fetch;
  window.fetch=function(...args) {
    const result=Reflect.apply(origFetch,this,args);
    result.then(r=>{
      if(r.ok && allowed(r.url) && !/event-stream/i.test(r.headers.get('content-type')||''))
        return r.clone().json().then(parse);
    }).catch(()=>{});
    return result;
  };
  const open=XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open=function(...args){
    const ret=Reflect.apply(open,this,args);
    if(allowed(args[1])) this.addEventListener('load',function(){
      try {
        if(this.status===200 && allowed(this.responseURL))
          parse(this.responseType==='json'?this.response:JSON.parse(this.responseText));
      } catch {}
    },{once:true});
    return ret;
  };
  // Observe only X's own post engagement events when the page opens such
  // a stream. Never open a stream or subscribe to topics ourselves.
  function onEngagement(event) {
    const raw=event.data;
    if(!publicPath()||typeof raw!=='string'||raw.length>65536||
       !raw.includes('tweet_engagement')||!/(?:view|impression)/i.test(raw))return;
    try{
      const msg=JSON.parse(raw);
      const topic=typeof msg.topic==='string'&&msg.topic.match(/^\/?tweet_engagement\/(\d{8,22})$/);
      if(!topic)return;
      const payload=typeof msg.payload==='string'?JSON.parse(msg.payload):msg.payload;
      const post=payload?.tweet_engagement??payload;
      if(!post||typeof post!=='object')return;
      const row=read({...post,tweetId:post.tweetId??post.tweet_id??post.id_str??post.id??topic[1],
        view_count:post.view_count??post.impression_count});
      if(row?.[0]===topic[1])emit([row],'stream');
    }catch{}
  }
  if(typeof window.EventSource==='function') {
    window.EventSource=new Proxy(window.EventSource,{
      construct(Target,args,newTarget) {
        const stream=Reflect.construct(Target,args,newTarget);
        try{
          const u=new URL(stream.url);
          if(['https://x.com','https://api.x.com'].includes(u.origin)&&/^\/(?:i\/api\/)?live_pipeline\/events\/?$/.test(u.pathname)){
            stream.addEventListener('message',onEngagement);
            stream.addEventListener('tweet_engagement',onEngagement);
          }
        }catch{}
        return stream;
      }
    });
  }
  // Some timeline cards are restored from X's own React cache.
  // Restrict traversal to the card's post fields, never app stores or user/session objects.
  // Some profile loads arrive as HTML with serialized post cards, before any
  // timeline fetch. Extract only matching ID/count pairs from the same object.
  const embedded=new Map(), seenScripts=new WeakSet();
  let chunks='',lastScan=0;
  function inlineCounts(text){
    if(!text || text.length>9000000 || !/(?:views|view_count|viewCount|impression_count)/.test(text))return;
    // Keep tuples per enclosing object, never match across sibling cards or quotes.
    const frames=[];
    const re=/"(?:rest_id|id_str|tweet_id|tweetId|postId|id|__typename|views|ext_views|viewCountInfo|view_count_info|legacy|public_metrics|publicMetrics|count|viewCount|view_count|viewsCount|impression_count|impressionCount)"\s*:\s*(?:"(\d{1,22}|[A-Za-z_]{1,40})"|(\d{1,22})(?!\d)|([\[{]))|"(?:[^"\\]|\\.)*"|[{}\[\]]/g;
    let m;
    while((m=re.exec(text))){
      const tag=m[0][0],top=frames.at(-1);
      const key=tag==='"'?m[0].slice(1,m[0].indexOf('"',1)):'';
      if(tag==='{'||tag==='['||m[3]){frames.push({key});continue;}
      if(!top)continue;
      if(tag==='}'||tag===']'){
        frames.pop();
        const parent=frames.at(-1);
        if(parent){
          if(top.key==='legacy'&&!top.skip){
            if(parent.id&&top.id&&parent.id!==top.id)parent.skip=true;
            parent.id??=top.id;parent.n??=top.n;
          }
          if(['views','ext_views','viewCountInfo','view_count_info','public_metrics','publicMetrics'].includes(top.key)&&!top.skip&&!top.id)parent.n??=top.n;
        }
        if(top.id&&top.n!==undefined&&!top.skip&&top.post)collect(embedded,top.id,top.n);
        continue;
      }
      const val=m[1]||m[2];
      if(!val)continue;
      if(key==='__typename'){if(nonPost(val))top.skip=true;if(/^(Tweet|Post)$/.test(val))top.post=true;continue;}
      if(['rest_id','id_str','tweet_id','tweetId','postId','id'].includes(key)&&idOK(val)){
        if(top.id&&top.id!==val)top.skip=true;
        if(key!=='id')top.post=true;
        top.id=val;
      }else if((key==='count'&&['views','ext_views','viewCountInfo','view_count_info'].includes(top.key)
         ||['views','viewCount','view_count','viewsCount','impression_count','impressionCount'].includes(key))&&valid(val))top.n=Number(val);
    }
    while(embedded.size>1000)embedded.delete(embedded.keys().next().value);
  }
  function hydration(){
    for(const script of document.scripts){
      if(script.src||seenScripts.has(script)||!script.textContent)continue;
      seenScripts.add(script);
      const raw=script.textContent;
      if(raw.length<32||raw.length>9000000)continue;
      try{
        const m=raw.match(/__next_f\.push\(\s*(\[1,\s*".*"\])\s*\)/s);
        if(m){
          const part=JSON.parse(m[1])[1];
          if(typeof part==='string'&&chunks.length+part.length<9000000)chunks+=part;
        }else if(/(?:views|view_count|viewCount|impression_count)/.test(raw)){
          if(raw.includes('\\"views\\"')||raw.includes('\\"rest_id\\"')) inlineCounts(raw.replace(/\\"/g,'"'));
          inlineCounts(raw);
        }
      }catch{}
    }
    if(chunks){
      const end=document.readyState==='loading'?chunks.lastIndexOf('\n')+1:chunks.length;
      if(end){inlineCounts(chunks.slice(0,end));chunks=chunks.slice(end);}
    }
  }
  function inspect(article, id) {
    let el=article;
    const stack=[], seen=new Set();
    for(let i=0;el && i<5;i++,el=el.parentElement) {
      const keys=Object.keys(el);
      const fiber=keys.find(k=>k.startsWith('__reactFiber$'));
      const props=keys.find(k=>k.startsWith('__reactProps$'));
      if(props) stack.push(el[props]);
      if(fiber) {
        let f=el[fiber];
        for(let j=0;f && j<32;j++,f=f.return){
          stack.push(f.memoizedProps);
          if(f.pendingProps!==f.memoizedProps)stack.push(f.pendingProps);
        }
        break;
      }
    }
    const found=new Map();
    while(stack.length && seen.size<350) {
      const o=stack.pop();
      if(!o || typeof o!=='object'||seen.has(o)) continue;
      seen.add(o);
      if(Array.isArray(o)){stack.push(...o.slice(0,30));continue;}
      const row=read(o);
      if(row?.[0]===id)collect(found,...row);
      for(const k of ['tweet','post','tweetResult','tweet_results','tweetData','tweetWithVisibilityResults',
        'result','item','content','entry','itemContent','data','legacy','props','status','originalTweet','retweeted_status_result','tweetResults','tweet_result','node','timelineItem','tweetInfo','postData','tweetDetail','tweetProps','statusData','tweetContent','tweetView','tweetViewModel','children']){
        if(o[k] && typeof o[k]==='object') stack.push(o[k]);
      }
    }
    if(found.get(id)!=null)return [id,found.get(id)];
  }
  function scan() {
    if(!publicPath()||document.hidden) return;
    if(Date.now()-lastScan<350)return;
    lastScan=Date.now();
    try{hydration()}catch{}
    const rows=[];
    for(const a of document.querySelectorAll('article')){
      const links=[...a.querySelectorAll('a[href*="/status/"]')].filter(l=>
        l.closest('article')===a && !a.contains(l.closest('div[role=link],[data-testid="quoteTweet"],[data-testid="tweetText"]')) && l.origin===location.origin);
      const link=links.find(l=>l.querySelector('time'))||links.find(l=>/\/analytics\/?$/.test(l.pathname));
      const id=link?.pathname.match(/\/status\/(\d+)/)?.[1];
      if(!idOK(id)) continue;
      let row;
      try{row=inspect(a,id)}catch{}
      if(!row&&embedded.get(id)!=null)row=[id,embedded.get(id)];
      if(row && (!cache.has(id) || row[1]>cache.get(id).n)) rows.push(row);
    }
    emit(rows,'card');
  }
  window.addEventListener('xm:scan:v1',scan);
  // Replay samples lost when the isolated listener starts after the page script.
  window.addEventListener('xm:ready:v1',()=>{
    if(cache.size)emit([...cache].map(([id,v])=>[id,v.n,v.t]),'card');
  },{once:true});
  document.addEventListener('DOMContentLoaded',scan,{once:true});
  for(const delay of [600,1600,3800])setTimeout(scan,delay);
})();
