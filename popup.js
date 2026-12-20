XMeterArt.legend(document.querySelector('.xm-legend'));
XMeterArt.legend(document.querySelector('.xm-totals'),true);
const el=id=>document.getElementById(id);
XMeterArt.connectMotion(el('motion'));
const demo=el('demo').querySelector('.xm-speed');
const systemDark=window.matchMedia?.('(prefers-color-scheme: dark)');
function drawDemo(){
  XMeterArt.showSpeed(demo,{kind:'live',rate:1474,label:'1,474/h'},!document.hidden,!!systemDark?.matches);
}
drawDemo();
document.addEventListener('visibilitychange',drawDemo);
systemDark?.addEventListener('change',drawDemo);
const access={origins:['https://api.x.com/*']};
async function show(op='status',args={}){
  const v=await chrome.runtime.sendMessage({op,...args});
  if(!v){el('note').textContent='无法读取记录，请重新加载扩展';return;}
  const full=v.active&&v.used>=v.limit;
  el('mode').textContent=v.active?(full?'API 已达上限 · 已暂停':'API 采样中 · 每 '+v.interval+' 分钟'):'网页模式 · 每 4 秒检查页面';
  el('status').textContent='已记录 '+v.count+' 条帖子'+(v.limit?'　API '+v.used+'/'+v.limit+' 帖次':'');
  el('recent').textContent=v.latest?'近 2 分钟有读数 '+v.recent+' 条 · 最近 '+new Date(v.latest).toLocaleTimeString('zh-CN',{hour12:false}):'等待 X 页面提供浏览量';
  if(v.error||op!=='status')el('note').textContent=v.error||'';

  el('stop').hidden=!v.active;
  el('settings').hidden=v.active&&!full;
}
el('start').onclick=async()=>{
  const token=el('key').value.trim();
  if(!/^[\x21-\x7E]{12,1024}$/.test(token)) {el('note').textContent='请填写有效的开发者令牌';return;}
  if(!await chrome.permissions.request(access)) {el('note').textContent='未授权，继续使用本机采样';return;}
  await show('enable',{token,interval:+el('interval').value,limit:+el('limit').value});
  el('key').value='';
};
async function stop(op){await show(op);await chrome.permissions.remove(access);}
el('clear').onclick=()=>stop('reset');
el('stop').onclick=()=>stop('stop');
show();

setInterval(()=>{if(!document.hidden)show()},4000);
