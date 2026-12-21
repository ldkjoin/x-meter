XMeterArt.legend(document.querySelector('.xm-legend'));
XMeterArt.legend(document.querySelector('.xm-totals'),true);
const el=id=>document.getElementById(id);
XMeterArt.connectMotion(el('motion'));
const demo=el('demo').querySelector('.xm-speed');
const systemDark=window.matchMedia?.('(prefers-color-scheme: dark)');
function drawDemo(){
  const sample=XMeter.summary([
    {n:2000,t:-3600000},{n:3174,t:-600000},{n:3274,t:-300000},{n:3474,t:0,src:'web'}
  ]);
  const draw=(node,minutes)=>XMeterArt.showSpeed(node,XMeter.display('',sample,minutes*60000),!document.hidden,!!systemDark?.matches);
  draw(demo,0);
  el('ages').querySelectorAll('.xm-speed').forEach((node,i)=>draw(node,[2,4,8,18][i]));
}
drawDemo();
document.addEventListener('visibilitychange',drawDemo);
systemDark?.addEventListener('change',drawDemo);
async function show(op='status'){
  const v=await chrome.runtime.sendMessage({op}).catch(()=>null);
  if(!v){el('note').textContent='无法读取记录，请重新加载扩展';return;}
  el('mode').textContent='网页自动同步 · 每 4 秒检查一次';
  el('status').textContent='本次记录 '+v.count+' 条帖子　近 1 分钟有读数 '+v.recent+' 条';
  el('recent').textContent=v.latest?'最近采样 '+new Date(v.latest).toLocaleTimeString('zh-CN',{hour12:false}):'等待 X 页面提供浏览量';
  el('note').textContent=op==='reset'?'本次记录已清空。收到新数据后将重新采样。':'';
}
el('clear').onclick=()=>show('reset');
show();
setInterval(()=>{if(!document.hidden)show()},4000);
