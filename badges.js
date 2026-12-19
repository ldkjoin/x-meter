// Artwork and thresholds shared by the popup and the timeline.
const XMeterArt=(()=>{
'use strict';
const speed=[1,50,100,150,200,300,500,800,1000,2000,5000,10000];
const reach=[0,100,200,300,500,800,1000,2000,5000,10000,50000,100000];
const names=['冰封','冰晶','融雪','轻风','提速','出色','强劲','炽热','起飞','疾驰','爆发','超新星'];
const totals=['初始','起步','积累','平稳','不错','升温','亮眼','突出','高热','破万','爆款','现象级'];
const colors=[
['#71b1de','#bcefff','#2973b2','#33668c','#abdbff'],
['#379cfa','#98deff','#1661ca','#1264ac','#77c7ff'],
['#09bde4','#7cffff','#007bd6','#006f9f','#59dcff'],
['#05b9ad','#73f7db','#008689','#007465','#60efd2'],
['#80b42d','#deff65','#2f9221','#41740b','#b0e861'],
['#ff9b00','#ffe362','#e85600','#a74800','#ffc55c'],
['#ff6d0a','#ffc534','#e63608','#ba3900','#ffab5c'],
['#fa481a','#ffab40','#cf1b0e','#c43212','#ff906f'],
['#fa3436','#ff944a','#c5102c','#d42135','#ff8089'],
['#f11c53','#ff7a75','#b5054f','#c81153','#ff83a9'],
['#ee176e','#ff8dcf','#a90a6b','#b70467','#ff82d1'],
['#e40863','#ff81ed','#7906c2','#9d139b','#fa91ff']];
const fmt=n=>n.toLocaleString('en-US');
const band=(arr,i)=>i===11?fmt(arr[i])+'+':fmt(arr[i])+'–'+fmt(arr[i+1]-1);
const tier=(arr,v)=>Math.max(0,arr.findLastIndex(n=>v>=n));
const star=(x,y,s,c)=>'<path class="xm-spark" transform="translate('+x+' '+y+') scale('+s+')" fill="'+c+'" d="M0 -4Q.6 -.65 3.6 0Q.6 .66 0 4Q-.6 .66 -3.6 0Q-.6 -.65 0 -4"/>';
let serial=0;
function symbol(i){
 const uid='xm-speed-'+(++serial),[c,l,d]=colors[i],g='url(#'+uid+')',h='url(#'+uid+'b)';
 const path=(shape,col=g,extra='')=>'<path d="'+shape+'" fill="'+col+'" '+extra+'/>';
 const line=(shape,col,w)=>path(shape,'none','stroke="'+col+'" stroke-width="'+w+'" stroke-linejoin="round" stroke-linecap="round"');
 let art='';
 if(i===0){
 for(let a=0;a<360;a+=60)art+='<g transform="rotate('+a+' 16 16)">'+line('M16 2V16M11.7 5.2L16 9.5L20.3 5.2',d,2.3)+line('M16 2V15M12 5L16 9L20 5',l,1.25)+path('M16 .8L18 3L16 5.1L14 3Z')+'</g>';
 art+=path('M16 9L22 12.5V19.5L16 23L10 19.5V12.5Z')+path('M16 12L19.4 14V18L16 20L12.6 18V14Z','#edffff')+star(27,5,.8,c)
 }else if(i===1){
 art+=path('M2 14L7 10L15 22L11 29Z')+path('M20 18L28 8L30 14L23 28L15 30Z')+path('M8 9L17 1L23 9L19 28L12 31Z')+path('M8 9L14 12L17 1Z','#d6faff')+path('M14 12L23 9L17 1Z',l)+path('M14 12L12 31L19 28Z',d)+path('M19 28L14 12L23 9Z',c)+line('M4 15L9 23M28 13L25 19','#d4ffff',1.2)+star(24,5,.85,'#68caff')
 }else if(i===2){
 art+=path('M16 1C14 6 4.8 13 4.8 19.6A11.2 11.2 0 0 0 27.2 19.6C27.2 12.5 19 7.9 16 1Z')+path('M6 20Q12 22 18 18T26 18Q26 27 16 29Q8 29 6 20Z',h)+line('M10 18Q10 15 14 11','#f3ffff',2.65)+line('M17 27Q21 26 23 23',l,1.3)+star(25,7,.93,c)
 }else if(i===3){
 art+=path('M1 6C10 9 20 2 31 4C25 8 21 17 20 20Q15 26 8 27L14 18Q3 17 1 6Z')+path('M1 6Q6 14 19 10L27 6Q15 16 6 14Z','#cbfff3')+path('M4 16Q12 19 22 13Q13 24 4 16Z',d)+line('M11 25Q20 11 28 6','#ddfff9',1.3)+line('M2 22H7M2 27H5',c,2)
 }else if(i===4){
 art+=path('M15 2H27L18 13H27L8 31L12 19H4Z')+path('M15 2H25L10 16H6Z',l)+path('M12 19L22 15L8 31Z',d)+path('M14 4H21L14 10Z','#fcffd4')+star(28,7,.71,c)+line('M3 24H7M2 11H6',c,1.8)
 }else if(i===5){
 art+=path('M16 1L19 5L28 9L30 17L24 26L16 31L7 26L2 17L4 9L13 5Z')+path('M16 1L19 5L28 9L16 12L4 9L13 5Z','#ffce47')+path('M2 17L12 18L16 31L7 26ZM30 17L20 18L16 31L24 26Z','#ef6904')+path('M16 4L20 8L26 10L27 17L22 24L16 28L10 24L5 17L6 10L12 8Z','#fff1a0')+path('M16 6L19 12L26 13L21 18L22 25L16 21.5L10 25L11 18L6 13L13 12Z','#fb8200')+path('M16 7L16 17L7 13L13 12Z','#ffd956')+path('M16 17L21 18L22 25L16 21Z','#dc5000')+star(26,5,1,'#ffb408')
 }else if(i===6){
 art+=path('M2 23Q1 10 29 1L24 8L31 6Q25 28 12 30Z')+path('M3 19L24 5L18 13L26 10L15 25Z','#ffd433')+'<circle cx="12" cy="20" r="10.3" fill="'+g+'"/><circle cx="12" cy="20" r="6.8" fill="#fff4ad"/><circle cx="11" cy="21" r="4.1" fill="#ffbb16"/>'+star(7,7,.9,c)
 }else if(i===7){
 art+=path('M14 1Q23 5 22 16Q26 13 25 9C35 24 22 31 16 31C4 31 -1 20 8 10Q7 14 11 16Q17 10 14 1Z')+path('M16 10C19 17 10 17 9 23Q9 30 16 30Q26 29 24 18Q22 22 20 21Q22 15 16 10Z','#ffbe18')+path('M17 18Q18 21 20 24Q21 30 16 30Q10 29 13 24Z','#fff5b2')+star(6,6,.7,c)
 }else{
 let ship='';
 if(i>=9)ship+=path('M7 16L3 22L3 28L11 24L21 24L29 28L29 22L25 16Z',i===11?'#6517ae':d)+path('M4 24L8 19L7 24ZM28 24L24 19L25 24Z',l);
 // Keep the nozzle anchored while the warm plume and bright core breathe independently.
 ship+='<g class="xm-jet">'+path('M11 22Q11 27 16 33Q21 27 21 22Z','#ff7609')
      +path('M12 23Q13 29 16 31Q19 28 20 23Z','#ffcb27')+'</g>'
      +path('M13.2 23L16 29.5L18.8 23Z','#fffde0','class="xm-core"');
 if(i>=9)ship+=path('M6 24L8 31L10 24ZM22 24L24 31L26 24Z','#ffb52d','class="xm-side"')
      +path('M7 24L8 28L9 24ZM23 24L24 28L25 24Z','#fff7b6');
 if(i>=10)ship+='<g class="xm-trails">'+line('M3 14V19M29 7V14',l,1.3)+'</g>';
 ship+=path('M10 13L5 19L4 25L11 22H21L28 25L27 19L22 13Z',g)+path('M10 14L5 21L11 19ZM22 14L27 21L21 19Z',l)+path('M11 19H21L20 24H12Z','#4a2e66')+path('M9 15Q9 6 16 .2Q23 6 23 15L21 22H11Z',h,'stroke="'+d+'" stroke-width=".75"')+path('M16 1Q11 6 10.4 9Q16 7.2 21.6 9Q20 5 16 1Z',g)+path('M18 4Q21 11 19 21L21 21Q25 12 18 4Z','#925ac7','opacity=".28"')+'<circle cx="16" cy="14" r="4.5" fill="'+d+'"/><circle cx="16" cy="14" r="3.35" fill="#282763"/><circle cx="15.7" cy="13.4" r="2.7" fill="#49d8ff"/><circle cx="14.8" cy="12.7" r="1.35" fill="#f5ffff"/>'+line('M12 21H20',c,1.5);
 if(i>=10)art+='<ellipse cx="16" cy="16" rx="15.4" ry="8" transform="rotate(-33 16 16)" fill="none" stroke="'+l+'" stroke-width="1.7"/>';
 art+='<g transform="rotate('+(i===8?32:i===9?22:i===10?33:27)+' 16 16)"><g class="xm-flight">'+ship+'</g></g>';
 art+=star(5,7,.79,i===11?'#ffbc12':l)+star(26,25,.67,i===11?'#ffe123':c);
 if(i>=10)art+=line('M3 26Q13 31 30 10',i===11?'#ffc741':l,1.45)+star(10,2,.58,c);
 if(i>=10)art+='<ellipse class="xm-orbit" cx="16" cy="16" rx="15.4" ry="8" transform="rotate(-33 16 16)" fill="none" stroke="#fff9b5" stroke-linecap="round" stroke-width="2" stroke-dasharray="4 72"/>';
 if(i===11)art+=star(28,13,.95,'#ffba19')+star(1,19,.7,'#fd4fa6')+star(18,30,.8,'#af66ff')
 }
 return '<svg aria-hidden="true" class="xm-logo" viewBox="0 0 32 32"><defs><linearGradient id="'+uid+'" x1="0" y1="0" x2=".68" y2="1"><stop stop-color="'+l+'"/><stop offset=".48" stop-color="'+c+'"/><stop offset="1" stop-color="'+d+'"/></linearGradient><linearGradient id="'+uid+'b"><stop stop-color="#bfdbfe"/><stop offset=".4" stop-color="#fff"/><stop offset="1" stop-color="'+(i===2?'#77efff':'#edceff')+'"/></linearGradient></defs>'+art+'</svg>';
}

function bars(i,width=21){
 const [base,hi,deep]=colors[i],id='xm-reach-'+(++serial);
 let art='<svg aria-hidden="true" width="'+width+'" height="'+width+'" viewBox="0 0 28 28"><defs><linearGradient id="'+id+'" x1=".25" y1="0" x2=".65" y2="1"><stop stop-color="'+base+'"/><stop offset="1" stop-color="'+deep+'"/></linearGradient></defs>';
 for(let k=0;k<5;k++){
 const height=7+k*3.8,level=Math.min(5,1+Math.floor(i/2));
 art+='<rect x="'+(1+k*5.35)+'" y="'+(26-height)+'" width="3.85" height="'+height+'" rx="1.85" fill="url(#'+id+')" opacity="'+(k<level?1:k===level&&i%2 ? .58 : .2)+'"/>';
 }
 if(i>5)art+=star(7.5,7,i>8?1.2:.92,i>8?'#fca40e':base);
 if(i>9)art+=star(14,3,.7,base);
 return art+'</svg>';
}
const statusIcons={
  flat:'M5 9H19M5 15H19',
  stale:'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 7V12L16 14',
  warm:'M4 18L10 12L13 15L20 6M13 6H20V13',
  empty:'M3 12H7L10 5L14 19L17 12H21'
};
// Only local vector constants are parsed. Post data is written separately as text.
const parser=new DOMParser();
function vector(i,isTotal,kind){
  const markup=i>=0?(isTotal?bars(i):symbol(i)):
    '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+(statusIcons[kind]||statusIcons.empty)+'" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"/></svg>';
  const svg=parser.parseFromString(markup.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '),'image/svg+xml').documentElement;
  if(svg.localName!=='svg')throw Error('Invalid badge geometry');
  return document.importNode(svg,true);
}
function span(cls){
  const el=document.createElement('span');
  el.className=cls;
  return el;
}
const text=(el,value)=>{if(el.textContent!==value)el.textContent=value};
const speedBand=v=>v>0?tier(speed,Math.max(1,Math.round(v))):-1;
const reachBand=v=>Number.isSafeInteger(v)&&v>=0?tier(reach,v):-1;
const speedRange=i=>band(speed,i);
const reachRange=i=>band(reach,i);
const compact=n=>n<1000000?fmt(n):n<1e8?Math.floor(n/1000)/10+'万':Math.floor(n/1e7)/10+'亿';
function mount(el,i,total,kind){
  const key=(total?'v':'s')+(i<0?kind:i);
  if(el.dataset.xmKey===key&&el.firstElementChild?.querySelector('svg')&&el.children.length===3)return;
  const pic=span('xm-pic');
  pic.append(vector(i,total,kind));
  el.replaceChildren(pic,span('xm-value'),span('xm-word'));
  el.dataset.xmKey=key;
  el.dataset.xmBand=String(i);
}
function showSpeed(el,info,live,dark){
  const {rate,label,kind}=info;
  const i=speedBand(rate);
  mount(el,i,false,kind);
  el.dataset.kind=kind;
  el.classList.toggle('xm-dark',dark);
  el.classList.toggle('xm-paused',!live||kind!=='live');
  el.classList.toggle('xm-good',i>=5&&i<8);
  el.classList.toggle('xm-hot',i>=8);
  const value=el.children[1];
  const numeric=i>=0&&rate>=1;
  const shown=numeric?(kind==='avg'?'均 ':kind==='interval'?'区间 ':'')+compact(Math.round(rate))+'/h':label;
  if(value.textContent!==shown){
    if(shown.endsWith('/h')){
      const unit=span('xm-unit');
      unit.textContent='/h';
      value.replaceChildren(shown.slice(0,-2),unit);
    }else text(value,shown);
  }
  text(el.lastElementChild,i>=0&&kind==='live'?names[i]:'');
}
function showTotal(el,n,dark,native=false){
  const i=reachBand(n);
  if(i<0){
    if(native){
      el.removeAttribute('data-xm-reach');
      el.querySelector(':scope > .xm-native')?.remove();
    }
    return;
  }
  if(native){
    // Keep the original analytics anchor, label, listeners and number intact.
    // CSS-generated labels are excluded from textContent used by the sampler.
    const link=el;
    el=link.querySelector(':scope > .xm-native');
    if(!el){
      el=span('xm-line xm-total xm-native');
      el.setAttribute('aria-hidden','true');
      link.append(el);
    }
    link.dataset.xmReach=String(i);
  }
  mount(el,i,true,'reach');
  el.classList.toggle('xm-dark',dark);
  el.classList.toggle('xm-strong',i>=6);
  const word=i>=6?totals[i]:'';
  if(native){
    el.children[1].dataset.xmText=compact(n);
    el.lastElementChild.dataset.xmText=word;
    el.title='累计浏览 '+fmt(n)+' 次 · '+totals[i]+' '+reachRange(i);
  }else{
    text(el.children[1],compact(n));
    text(el.lastElementChild,word);
  }
}
function legend(root,isTotal=false){
  const arr=isTotal?reach:speed;
  root.replaceChildren(...arr.map((v,i)=>{
    const row=document.createElement('div'),icon=span('xm-line xm-example'),caption=span('xm-caption'),range=span('xm-range');
    mount(icon,i,isTotal,'live');
    if(!isTotal&&i>=8)icon.classList.add('xm-rocket');
    caption.textContent=(isTotal?totals:names)[i];
    range.textContent=band(arr,i);
    icon.replaceChildren(icon.firstElementChild,caption,range);row.append(icon);
    return row;
  }));
}
return {names,totals,speedRange,reachRange,speedBand,reachBand,showSpeed,showTotal,legend};
})();
