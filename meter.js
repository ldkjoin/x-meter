// Pure sampling and presentation rules shared by the worker and the tab.
const XMeter = (() => {
  'use strict';
  const minute=60000, horizon=15*minute, fresh=2*minute;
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
    a.push({n,t,src});
    data[id]=a.slice(-48);
    return true;
  }
  function summary(a,now) {
    const end=a?.at(-1);
    if(!end||now-end.t>6*60*minute) return null;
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
  const compact=n=>n>=1e8?+(n/1e8).toFixed(1)+'亿':n>=1e4?+(n/1e4).toFixed(1)+'万':number(n);
  const hourly=(n,short=false)=>n>0&&n<1?'<1/h':(short?compact:number)(Math.round(n))+'/h';
  function duration(ms) {
    const s=Math.floor(Math.max(0,ms)/1000);
    if(s<60) return s+' 秒';
    if(s>=3600) return Math.floor(s/3600)+' 小时 '+Math.floor(s/60%60)+' 分钟';
    return Math.floor(s/60)+' 分'+(s%60?' '+s%60+' 秒':'钟');
  }
  function display(id,v,now) {
    if(!v) return {kind:'empty',label:'待取数',lines:['X 尚未提供可识别的浏览量','打开该帖详情后可再检查一次']};
    const life=postAge(id,v), age=Math.max(0,now-v.t);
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
        kind='flat'; label='未变';
        lines.push('两次读数相同，X 的统计可能有延迟');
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
    if(age>=fresh){
      kind='stale';rate=null;
      label=age>=5*minute?'待更新':'上次 '+label.replace('区间 ','');
      lines.push('已有 '+Math.floor(age/minute)+' 分钟没有新读数，以上为历史数据');
    }
    const src={web:'页面响应',dom:'页面数字',card:'帖子卡片',api:'X 官方 API'}[v.src]||'页面';
    lines.push(src+'  ·  '+new Date(v.t).toLocaleTimeString('zh-CN',{hour12:false}));
    return {kind,label,rate,lines};
  }
  return {validId,validCount,record,summary,display};
})();
