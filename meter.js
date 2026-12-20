// Pure sampling and presentation rules shared by the worker and the tab.
const XMeter = (() => {
  'use strict';
  const minute=60000, horizon=15*minute;
  const validId=id=>typeof id==='string' && /^\d{8,22}$/.test(id);
  const validCount=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e15;
  function record(data,id,n,src,t) {
    if(!validId(id)||!validCount(n)||!Number.isSafeInteger(t)) return false;
    let a=data[id]||[];
    const last=a.at(-1);
    if(last){
      const gap=t-last.t;
      if(gap<0) return false;
      // Rereading static markup is never another sample, even after a long gap.
      if((src==='dom'||src==='card') && n<=last.n) return false;
      if(n<last.n && gap<=horizon) return false;
      if(n===last.n && gap<30000) return false;
      if(gap>horizon) a=[];
    }
    a=a.filter(x=>t-x.t<=horizon);
    // Keep the first observation and an updating tail. Fixed buckets prevent
    // rapid changes from continually moving the only baseline forward.
    if(a.length>1 && Math.floor(a.at(-1).t/20000)===Math.floor(t/20000)) a.pop();
    const sample={n,t,src};
    // Keep the start of the current run even when its first sample ages out.
    if(last?.n===n && t-last.t<=horizon) sample.flatSince=last.flatSince??last.t;
    a.push(sample);
    data[id]=a.slice(-48);
    return true;
  }
  function summary(a) {
    const end=a?.at(-1);
    if(!end) return null;
    // Prefer the shortest span of at least 90 s. Warm up from 30 s.
    const eligible=a.filter(p=>end.t-p.t>=30000&&end.t-p.t<=horizon);
    const recent=eligible.filter(p=>end.t-p.t<=5*minute);
    const start=recent.findLast(p=>end.t-p.t>=90000) || recent[0] || eligible.at(-1);
    return {...end,start,first:a[0]};
  }
  function postAge(id,v) {
    if(!v||!validId(id)) return null;
    const birth=Number(BigInt(id)>>22n)+1288834974657;
    if(birth<1325376000000||birth>v.t) return null;
    return v.t-birth;
  }
  const number=n=>n.toLocaleString('zh-CN');
  const compact=n=>n>=1e8?+(n/1e8).toFixed(1)+'亿':n>=1e6?+(n/1e4).toFixed(1)+'万':number(n);
  const hourly=(n,short=false)=>n>0&&n<1?'<1/h':(short?compact:number)(Math.round(n))+'/h';
  function duration(ms) {
    const s=Math.floor(Math.max(0,ms)/1000);
    if(s<60) return s+' 秒';
    if(s>=3600) return Math.floor(s/3600)+' 小时 '+Math.floor(s/60%60)+' 分钟';
    return Math.floor(s/60)+' 分'+(s%60?' '+s%60+' 秒':'钟');
  }
  function flatDuration(ms) {
    const minutes=Math.floor(ms/minute);
    if(minutes<1) return Math.floor(ms/1000)+'秒';
    if(minutes<60) return minutes+'分钟';
    const hours=Math.floor(minutes/60);
    return hours+'小时'+(minutes%60?minutes%60+'分':'');
  }
  // The clock can change the presentation, but never the observation or the rate.
  function freshness(age) {
    const mins=Math.floor(Math.max(age,0)/minute);
    const phase=mins<1?'fresh':mins<3?'soft':mins<5?'still':mins<15?'past':'waiting';
    const hours=Math.floor(mins/60);
    const ago=!mins?'':!hours?mins+'分钟前':hours<24?hours+'小时'+(mins%60?mins%60+'分':'')+'前':Math.floor(hours/24)+'天前';
    return {phase,ago};
  }
  function display(id,v,now) {
    if(!v) return {kind:'empty',label:'待取数',lines:['X 尚未提供可识别的浏览量','打开该帖详情后可再检查一次']};
    const life=postAge(id,v), {phase,ago}=freshness(now-v.t);
    const avg=life===null?null:v.n*3600000/Math.max(minute,life);
    let kind='avg',label='待复测',rate=null;
    const lines=[];
    if(v.start){
      const ms=v.t-v.start.t, delta=v.n-v.start.n;
      const span=duration(ms);
      lines.push(number(v.start.n)+' → '+number(v.n)+'  ·  间隔 '+span);
      if(delta>0){
        rate=Math.round(delta*3600000/ms);
        kind=ms>5*minute?'interval':'live';
        label=(kind==='interval'?'区间 ':'')+hourly(rate,true);
        lines.push('新增 '+number(delta)+' 次，折合 '+hourly(rate));
      }else{
        // Only count time confirmed by observations, never time spent waiting for X.
        const flatMs=v.t-(v.flatSince??v.start.t);
        kind='flat'; label=flatDuration(flatMs)+'未变';
        lines.push('截至最近一次采样，浏览量已连续 '+duration(flatMs)+'未变',
          'X 的统计可能有延迟');
      }
    }else{
      const gain=v.n-(v.first?.n??v.n);
      if(gain>0){
        label='+'+compact(gain);kind='warm';
        lines.push(duration(v.t-v.first.t)+'内新增 '+number(gain)+' 次');
      }else if(avg>0){
        rate=avg;
        label='均 '+hourly(avg,true);
      }
      lines.push('需两次间隔至少 30 秒的读数才能计算近期流速');
    }
    if(avg!==null) lines.push('发布均速  '+hourly(avg)+(life<minute?'（按 1 分钟计）':''));
    if(ago) lines.push('流速和浏览量最后更新于 '+ago+'，等待 X 提供新读数');
    if(phase==='past'||phase==='waiting'){
      kind='stale';
      rate=null;
      label=(phase==='past'?'上次 ':'待更新 ')+label;
    }
    const src={web:'页面响应',dom:'页面数字',card:'帖子卡片',stream:'页面推送'}[v.src]||'页面';
    lines.push(src+'  ·  '+new Date(v.t).toLocaleTimeString('zh-CN',{hour12:false}));
    return {kind,rate,lines,phase,ago,value:label,label:ago?label+' · '+ago:label};
  }
  return {validId,validCount,record,summary,display};
})();
