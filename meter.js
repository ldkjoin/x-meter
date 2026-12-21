// Observation times are supplied by X page data. The wall clock only ages a badge.
const XMeter = (() => {
  'use strict';
  const minute=60000, hour=60*minute, five=5*minute;
  const validId=id=>typeof id==='string' && /^\d{8,22}$/.test(id);
  const validCount=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e15;
  const separated=(small,big)=>big>=Math.max(1000,small*100) ||
    (small>=1 && big>=small*10 && big>=100 && (String(big).startsWith(String(small)) || String(big).endsWith(String(small))));
  const fromPage=src=>src==='web'||src==='stream';
  function record(data,id,n,src,t) {
    if(!validId(id)||!validCount(n)||!Number.isSafeInteger(t))return false;
    let a=data[id]||[];
    const last=a.at(-1);
    if(last){
      const gap=t-last.t;
      const fresh=fromPage(src), previousFresh=fromPage(last.src);
      const repair=!previousFresh && n<last.n && separated(n,last.n) &&
        (fresh || src==='label' || (src==='dom'&&last.src==='dom'));
      // A post response can cross the bridge just after the conflicting DOM.
      if(gap<0 && !(repair && fresh && gap>=-2000))return false;
      if(n===last.n){
        // Re-scanning the same text, including in another tab, proves nothing.
        if(!fresh)return false;
        if(gap===0){
          if(previousFresh)return false;
          last.src=src;
          return true;
        }
      }
      if(n<last.n){
        if(!repair && (!fresh || gap<=15*minute))return false;
        a=[]; // Never subtract a corrected total from an incompatible history.
      }else if(n>last.n && separated(last.n,n)){
        if(!fresh)return false;
        if(!previousFresh)a=[];
      }
    }
    // Keep the newest sample plus a roughly 30 s history. Preserve the last
    // observation at or before the hour boundary even after a long silence.
    if(a.length && (t===last.t || (a.length>1 && t-last.t<30000 && last.t-a.at(-2).t<30000)))a.pop();
    a.push({n,t,src});
    while(a.length>1 && a[1].t<=t-hour)a.shift();
    data[id]=a;
    return true;
  }
  // Only interpolate across short gaps. Equal totals bracketing a boundary
  // determine its exact value even if the observations were far apart.
  function atTime(a,t,maxGap){
    const left=a.findLast(p=>p.t<=t);
    if(!left)return null;
    if(left.t===t)return {n:left.n,t,exact:true};
    const right=a.find(p=>p.t>t);
    if(!right)return null;
    if(left.n===right.n)return {n:left.n,t,exact:true};
    const span=right.t-left.t;
    if(span>maxGap)return null;
    return {n:left.n+(right.n-left.n)*(t-left.t)/span,t,exact:false};
  }
  function trendPoint(a,t){
    const point=atTime(a,t,2*minute);
    if(point)return point;
    // A site refresh a few seconds off a five-minute boundary is still useful
    // for an explicitly approximate trend. Never use this for an hourly zero.
    let near;
    for(const p of a){
      const dt=Math.abs(p.t-t);
      if(dt<=15000&&(!near||dt<Math.abs(near.t-t)))near=p;
    }
    return near?{n:near.n,t:near.t,exact:false}:null;
  }
  function summary(a){
    const end=a?.at(-1);
    if(!end)return null;
    const cutoff=end.t-hour;
    const start=atTime(a,cutoff,five);
    // With sparse observations, use an explicitly labelled measured interval
    // for an estimate. Do not stretch a few seconds of activity into an hour.
    let partial=null;
    if(!start){
      for(const p of a){
        if(end.t-p.t<five)break;
        if(p.t<cutoff-five||p.n>=end.n)continue;
        if(!partial||Math.abs(p.t-cutoff)<Math.abs(partial.t-cutoff))partial=p;
      }
    }
    const middle=trendPoint(a,end.t-five);
    const earlier=trendPoint(a,end.t-2*five);
    let trend=null;
    if(middle&&earlier){
      const recent=Math.round(end.n-middle.n), previous=Math.round(middle.n-earlier.n);
      trend={recent,previous,approx:!middle.exact||!earlier.exact,
        direction:recent>previous?'up':recent<previous?'down':'steady'};
    }
    return {...end,start,partial,trend};
  }
  function postAge(id,v) {
    if(!v||!validId(id))return null;
    const birth=Number(BigInt(id)>>22n)+1288834974657;
    return birth<1325376000000||birth>v.t?null:v.t-birth;
  }
  const number=n=>n.toLocaleString('zh-CN');
  const compact=n=>n<1000000?number(n):n<1e8?Math.floor(n/1000)/10+'万':Math.floor(n/1e7)/10+'亿';
  const hourly=(n,short=false)=>n>0&&n<1?'<1/h':(short?compact:number)(Math.round(n))+'/h';
  function duration(ms) {
    const s=Math.floor(ms/1000);
    if(s<60)return s+' 秒';
    return Math.floor(s/60)+' 分'+(s%60?' '+s%60+' 秒':'钟');
  }
  function timeAgo(age) {
    const mins=Math.floor(Math.max(age,0)/minute);
    if(!mins)return '';
    if(mins<60)return mins+'分钟前';
    const hours=Math.floor(mins/60);
    if(hours<24)return hours+'小时'+(mins%60?mins%60+'分':'')+'前';
    return Math.floor(hours/24)+'天前';
  }
  const arrows={up:'↑',steady:'→',down:'↓'};
  const directions={up:'加速',steady:'持平',down:'放缓'};
  function display(id,v,now) {
    if(!v)return {kind:'empty',label:'待取数',lines:['X 尚未提供可识别的浏览量','打开该帖详情后可再检查一次']};
    const life=postAge(id,v), ago=timeAgo(now-v.t);
    const avg=life===null?null:v.n*hour/Math.max(minute,life);
    const lines=[];
    let rate=null,kind='empty';
    const young=life!==null&&life<hour;
    if(v.n===0){
      kind='zero';rate=0;
      lines.push('累计浏览为 0，近 60 分钟新增 0 次');
    }else if(!young&&v.start){
      const gain=v.n-v.start.n;
      if(v.start.exact){
        rate=gain;kind=gain===0?'zero':'live';
        lines.push('近 60 分钟新增 '+number(gain)+' 次',
          '1 小时前 '+number(v.start.n)+' → 本次 '+number(v.n));
      }else{
        kind='estimate';rate=gain;
        lines.push('近 60 分钟估计新增 '+(gain<1?'不足 1':number(Math.round(gain)))+' 次',
          '按相邻读数估算 1 小时前的浏览量');
      }
    }else if(!young&&v.partial){
      kind='estimate';
      const span=v.t-v.partial.t, delta=v.n-v.partial.n;
      rate=delta*hour/span;
      lines.push('按实测 '+duration(span)+' 新增 '+number(delta)+' 次估算',
        number(v.partial.n)+' → '+number(v.n)+'  ·  折合 '+hourly(rate));
    }else if(avg!==null){
      kind='avg';rate=avg;
      lines.push(young?'发布不足 1 小时，先显示发布均速':'小时读数不足，先显示发布均速');
    }else lines.push('等待足够的采样记录');
    if(avg!==null&&v.n>0)lines.push('发布均速  '+hourly(avg)+(life<minute?'（按 1 分钟计）':''));
    const trend=v.trend && (life===null||life>=2*five)?v.trend:null;
    if(trend){
      const {recent,previous,direction,approx}=trend;
      lines.push((approx?'趋势估算  ':'')+'近 5 分钟 +'+number(recent)+'  ·  前 5 分钟 +'+number(previous)+
        '  '+arrows[direction]+' '+directions[direction]);
    }else lines.push('缺少可比较的两个 5 分钟区间');
    const value=rate===null?'待复测':(kind==='avg'?'均 ':kind==='estimate'?'估 ':'')+hourly(rate,true);
    if(ago)lines.unshift(ago+'更新，以下数据截至上次有效采样');
    const source={web:'页面响应',dom:'页面数字',label:'浏览量标注',card:'帖子卡片',stream:'页面推送'}[v.src]||'页面';
    lines.push(source+'  ·  '+new Date(v.t).toLocaleTimeString('zh-CN',{hour12:false}));
    const arrow=trend&&rate!==null?arrows[trend.direction]:'';
    const label=value+(arrow?' '+arrow:'')+(ago?' · '+ago+'更新':'');
    return {kind,rate,lines,ago,value,arrow,trend,label};
  }
  return {validId,validCount,separated,record,summary,display};
})();
