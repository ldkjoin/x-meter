// Artwork and thresholds shared by the popup and the timeline.
const XMeterArt=(()=>{
'use strict';
const speed=[0,50,100,150,200,300,500,800,1000,2000,5000,10000];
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
// The local viewBox is 32×32. Keep movement inside the icon, separate from the
// label, and put each moving layer inside its own native SVG transform.
function symbol(i){
  const id='xm-speed-'+(++serial), [base,light,deep]=colors[i];
  const fill='url(#'+id+')',glass='url(#'+id+'b)',flame='url(#'+id+'f)';
  const group=(cls,body)=>'<g class="xm-'+cls+'">'+body+'</g>';
  const at=(t,body)=>'<g transform="'+t+'">'+body+'</g>';
  const path=(shape,color=fill,attrs='')=>'<path d="'+shape+'" fill="'+color+'" '+attrs+'/>';
  const line=(d,color,w)=>path(d,'none','stroke="'+color+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"');
  const dot=(x,y,r,color)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color+'"/>';
  const gradient=(suffix,axis,stops)=>'<linearGradient id="'+id+suffix+'" '+axis+'>'+
    stops.map(([pos,col])=>'<stop offset="'+pos+'" stop-color="'+col+'"/>').join('')+'</linearGradient>';
  const defs=gradient('','x1="0" y1="0" x2=".68" y2="1"',[[0,light],[.5,base],[1,deep]])+
    gradient('b','x1="0" y1="0" x2="1" y2=".25"',[[0,'#88bffb'],[.36,'#ffffff'],[.65,'#f3f9ff'],[1,'#9397d9']])+
    gradient('f','x1="0" y1="0" x2="0" y2="1"',[[0,'#fff2a6'],[.34,'#ffcf36'],[.73,'#ff771d'],[1,i===11?'#ff29cd':'#ff3434']]);
  let art='';
  if(i===0){
    let arms='';
    for(let a=0;a<360;a+=60){
      arms+=at('rotate('+a+' 16 16)',line('M16 2V16M11.7 5.2L16 9.5L20.3 5.2',deep,2.6)
        +line('M16 2V15M12 5L16 9L20 5',light,1.4)+path('M16 .8L18 3L16 5.1L14 3Z'));
    }
    art=group('frost',arms+path('M16 9L22 12.5V19.5L16 23L10 19.5V12.5Z')+
      path('M16 12L19.4 14V18L16 20L12.6 18V14Z','#edffff'))+star(27,5,1,base)+star(4,24,.65,base);
  }else if(i===1){
    // A cold, hovering ship with crystal fins, glacial facets and no hot exhaust.
    art=group('ice-ship',path('M6 27L4 15L11 19L16 30L22 19L29 15L26 27L16 31Z')
      +path('M4 15L11 19L6 27ZM29 15L22 19L26 27Z','#8ce6ff')
      +path('M9 18L11 9L16 1L21 9L23 18L20 24L12 24Z',glass,'stroke="#1074cc" stroke-width="1.2"')
      +path('M10.7 10L16 .6L21.3 10L16 8Z')+path('M16 1L16 8L11 10Z','#c4f8ff')
      +path('M9.5 14L4 22L10.5 20ZM22.5 14L28 22L21.5 20Z',deep)
      +dot(16,14.3,4.45,deep)+dot(16,14.3,3,'#42caff')+dot(15,13,1.4,'#efffff')
      +path('M11 22H21L16 29Z')+line('M12 21H20','#f1ffff',1.3)
      +group('facet',path('M6 22L14 8L18 8L11 22Z','#fff')))
      +star(5,8,1,base)+star(26,5,.65,light);
  }else if(i===2){
    art=group('drop',path('M16 1C14 6 5.4 12 5.4 18.7A10.6 10.6 0 0 0 26.6 18.7C26.6 12 19 8 16 1Z')
      +path('M6 19Q11 23 18 18T26 18Q25 27 16 28Q8 28 6 19Z','#55e5fc')
      +line('M10 17Q10 14 14 10','#f3ffff',2.65)+line('M17 26Q21 25 23 22','#cffbff',1.4))
      +group('ripple','<ellipse cx="16" cy="29" rx="13" ry="2.2" stroke="'+base+'" stroke-width="1.6" fill="none"/>')
      +star(25,6,.83,base);
  }else if(i===3){
    art=group('slip',line('M3 19L8 16M4 25L12 20M10 27L15 24',base,1.65))
      +group('plane',path('M2 12L29 4L21 28L14 20L9 24L9 16Z',deep)
      +path('M2 12L29 4L10 16Z',light)+path('M10 16L29 4L14 19L10 24Z','#007977')
      +path('M14 19L29 4L21 28Z')+line('M5 12L26 5.6L14 18.6','#e0fffb',1.15));
  }else if(i===4){
    const bolt='M15 2H27L18 13H27L8 31L12 19H4Z';
    art=group('echo',path(bolt,base))+group('bolt',path(bolt)+path('M15 2H25L10 16H6Z',light)
      +path('M12 19L22 15L8 31Z',deep)+path('M14 4H21L14 10Z','#fcffd4'))
      +star(28,7,.82,base)+line('M3 24H7M2 11H6',base,1.8);
  }else if(i===5){
    art=group('medal',path('M16 1L19 5L28 9L30 17L24 26L16 31L7 26L2 17L4 9L13 5Z')
      +path('M16 1L19 5L28 9L16 12L4 9L13 5Z','#ffce47')
      +path('M2 17L12 18L16 31L7 26ZM30 17L20 18L16 31L24 26Z','#ef6904')
      +path('M16 4L20 8L26 10L27 17L22 24L16 28L10 24L5 17L6 10L12 8Z','#fff1a0')
      +group('gold-star',path('M16 6L19 12L26 13L21 18L22 25L16 21.5L10 25L11 18L6 13L13 12Z','#fb8200')
        +path('M16 7L16 17L7 13L13 12Z','#ffd956')+path('M16 17L21 18L22 25L16 21Z','#dc5000')))
      +group('glint',star(7,18,1.1,'#fff'))+star(26,5,1,base);
  }else if(i===6){
    // The head runs down-left. Tail and embers stretch in the opposite direction.
    art=group('cinders',line('M2 14L9 7M16 29L23 22','#ff9d08',2)+dot(13,4,1.4,'#ff620e'))
      +group('meteor',group('wake',path('M3 18Q7 8 30 1L25 9L31 6Q25 27 13 29Z','#f54705')
        +path('M4 19L26 5L18 14L27 11L15 27Z','#ffac12')
        +path('M6 20L21 11L16 19L23 16L14 25Z','#ffef65'))
      +dot(11.7,20.2,9.6,fill)+dot(11.7,20.2,7.4,'#ffb11b')
      +group('firecore',dot(11.7,20.2,5.8,'#fff9bb')+dot(10.4,21.5,3,'#fff')))
      +star(5,6,.8,base);
  }else if(i===7){
    art=group('ember',dot(9,10,1.65,base)+dot(24,12,1.25,'#ffae12'))
      +group('blaze',path('M14 1Q23 5 22 16Q26 13 25 9C35 24 22 31 16 31C4 31 -1 20 8 10Q7 14 11 16Q17 10 14 1Z')
      +group('tongue',path('M16 10C19 17 10 17 9 23Q9 30 16 30Q26 29 24 18Q22 22 20 21Q22 15 16 10Z','#ffbe18'))
      +path('M17 18Q18 21 20 24Q21 30 16 30Q10 29 13 24Z','#fff5b2'))+star(6,6,.72,base);
  }else{
    const tilt=[34,36,39,42][i-8],trim=i===11?'#6313bf':deep;
    const rim=i===11?'#ffe6ff':'#ffeec5';
    const orbit='<ellipse cx="16" cy="16" rx="16.6" ry="8.7" transform="rotate(-32 16 16)" fill="none" ';
    if(i>=10)art+=orbit+'stroke="'+light+'" stroke-width="1.4" opacity=".72"/>';
    if(i===11)art+=group('corona',line('M16 1V4M16 28V31M1 16H4M28 16H31M5 5L7 7M25 25L27 27M5 27L7 25M25 7L27 5','#ffcd5c',1.9));
    let ship=group('jet',path('M10.7 21L11.5 27L13 26L16 35L19 26L20.5 27L21.3 21Z',flame)
      +path('M12.4 22L16 32L19.6 22Z','#ffdd37'))
      +group('core',path('M13.3 22Q13 26 16 30Q19 26 18.7 22Z','#fffde4'));
    if(i>=9){
      ship+=group('side',path('M4 22L6.6 31L9 22ZM23 22L25.4 31L28 22Z',flame)
        +path('M5.2 22L6.6 28L8 22ZM24 22L25.4 28L26.8 22Z','#fff6bc'))
        +path('M4 23V17L7 11L10 17V23ZM22 23V17L25 11L28 17V23Z',glass,'stroke="'+trim+'" stroke-width=".9"')
        +path('M4 20H10V23H4ZM22 20H28V23H22Z',trim);
    }
    ship+=path('M11 12L5.5 18L5 24L12 20H20L27 24L26.5 18L21 12Z',trim,'stroke="'+rim+'" stroke-width=".85"')
      +path('M10 13L6 21L11 18ZM22 13L26 21L21 18Z',light)
      +path('M10.5 18H21.5L20 23H12Z','#332349')+line('M12.5 23H19.5','#ffe898',1.5)
      +path('M9 14Q9 7 16 1.3Q23 7 23 14L21 20.5H11Z',glass,'stroke="'+trim+'" stroke-width=".9"')
      +path('M10 9Q11 5 16 1Q21 5 22 9Q16 6.6 10 9Z',fill,'stroke="'+rim+'" stroke-width=".85"')
      +path('M18 4Q21 11 19 20H21Q25 12 18 4Z','#7443b5','opacity=".26"')
      +dot(16,13.5,4.55,trim)+dot(16,13.5,3.5,'#183678')+dot(16,13.7,2.65,'#40d7ff')
      +dot(15,12.35,1.16,'#f6ffff')+line('M12 20H20',base,1.4);
    const streaks=group('trails',line('M4 8V15M28 13V18',rim,1.75))
      +group('trail-alt',line('M7 10V14M25 5V12',light,1.65));
    art+=at('rotate('+tilt+' 16 16)',streaks+group('flight',ship))
      +star(5,6,1,'#ffe57d')+star(26,26,.88,i===11?'#ffe92a':light);
    if(i>=10)art+=line('M2 25Q11 33 30 11',i===11?'#ffcc37':light,1.45)
      +orbit+'class="xm-orbit" stroke="#fffbe7" stroke-linecap="round" stroke-width="2.2" stroke-dasharray="5 76.5"/>';
    if(i===11)art+=star(28,13,.95,'#ffba19')+star(1,19,.7,'#fd4fa6')+star(18,30,.8,'#af66ff');
  }
  return '<svg aria-hidden="true" class="xm-logo" viewBox="0 0 32 32"><defs>'+defs+'</defs>'+art+'</svg>';
}

function bars(i,width=21){
 const [base,hi,deep]=colors[i],id='xm-reach-'+(++serial);
 let art='<svg aria-hidden="true" class="xm-bars'+(i>=6?' xm-strong-bars':'')+'" width="'+width+'" height="'+width+'" viewBox="0 0 28 28"><defs><linearGradient id="'+id+'" x1=".25" y1="0" x2=".65" y2="1"><stop stop-color="'+base+'"/><stop offset="1" stop-color="'+deep+'"/></linearGradient></defs>';
 let outline='';
 for(let k=0;k<5;k++){
 const height=7+k*3.8,level=Math.min(5,1+Math.floor(i/2));
 if(k<level){
   const x=1.2+k*5.35;
   outline+='M'+x+' 26v-'+height+'h3.4v'+height+'Z';
 }
 art+='<rect x="'+(1+k*5.35)+'" y="'+(26-height)+'" width="3.85" height="'+height+'" rx="1.85" fill="url(#'+id+')" opacity="'+(k<level?1:k===level&&i%2 ? .58 : .2)+'"/>';
 }
 art+='<defs><clipPath id="'+id+'-cut"><path d="'+outline+'"/></clipPath></defs>'+
   '<g clip-path="url(#'+id+'-cut)"><path class="xm-halo" fill="#fff" d="M0 3H5L0 26H-5Z"/></g>';
 if(i>5)art+=star(7.5,7,i>8?1.2:.92,i>8?'#fca40e':base);
 if(i>9)art+=star(14,3,.7,base);
 return art+'</svg>';
}
// Only local vector constants are parsed. Post data is written separately as text.
const parser=new DOMParser();
function vector(i,isTotal){
  const markup=i>=0?(isTotal?bars(i):symbol(i)):
    '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 12H7L10 5L14 19L17 12H21" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"/></svg>';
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
const speedBand=v=>Number.isFinite(v)&&v>=0?tier(speed,Math.round(v)):-1;
const reachBand=v=>Number.isSafeInteger(v)&&v>=0?tier(reach,v):-1;
const speedRange=i=>band(speed,i);
const reachRange=i=>band(reach,i);
const compact=n=>n<1000000?fmt(n):n<1e8?Math.floor(n/1000)/10+'万':Math.floor(n/1e7)/10+'亿';
function mount(el,i,total){
  const key=(total?'v':'s')+i;
  const parts=el.children;
  const ready=(parts.length===3||(!total&&parts.length===4&&parts[3].matches('.xm-when')))&&
    parts[0].matches('.xm-pic')&&parts[1].matches('.xm-value')&&parts[2].matches('.xm-word');
  // Updating a timestamp or trend must not restart the SVG's animation.
  if(ready&&el.dataset.xmKey===key&&parts[0].querySelector('svg'))return;
  const pic=span('xm-pic');
  pic.append(vector(i,total));
  if(ready)parts[0].replaceWith(pic);
  else el.replaceChildren(pic,span('xm-value'),span('xm-word'));
  el.dataset.xmKey=key;
  el.dataset.xmBand=String(i);
}
function showSpeed(el,info,live,dark){
  const {rate,label,kind,ago,arrow}=info;
  const i=speedBand(rate);
  mount(el,i,false);
  el.dataset.kind=kind;
  el.classList.toggle('xm-dark',dark);
  el.classList.toggle('xm-paused',!live||i<0||rate===0);
  el.classList.toggle('xm-good',i>=5&&i<8);
  el.classList.toggle('xm-hot',i>=8);
  const value=el.children[1];
  const shown=info.value??(i>=0?(kind==='avg'?'均 ':kind==='estimate'?'估 ':'')+compact(Math.round(rate))+'/h':label);
  if(value.textContent!==shown+(arrow?' '+arrow:'')){
    if(shown.endsWith('/h')){
      const unit=span('xm-unit');
      unit.textContent='/h';
      value.replaceChildren(shown.slice(0,-2),unit);
    }else text(value,shown);
    if(arrow){
      const trend=span('xm-trend');
      trend.textContent=' '+arrow;
      trend.setAttribute('aria-hidden','true');
      value.append(trend);
    }
  }
  text(el.children[2],i>=0&&(kind==='live'||kind==='zero')?names[i]:'');
  let when=el.children[3];
  if(ago){
    if(!when){when=span('xm-when');el.append(when)}
    text(when,ago+'更新');
  }else when?.remove();
}
function showTotal(el,n,dark,native=false,live=true,info={}){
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
  mount(el,i,true);
  el.classList.toggle('xm-paused',!live);
  el.classList.toggle('xm-dark',dark);
  el.classList.toggle('xm-strong',i>=6);
  const word=i>=6?totals[i]:'';
  if(native){
    el.children[1].dataset.xmText=compact(n);
    el.lastElementChild.dataset.xmText=word;
    el.title='累计浏览 '+fmt(n)+' 次 · '+totals[i]+' '+reachRange(i)+(info.ago?' · '+info.ago+'更新':'');
  }else{
    text(el.children[1],compact(n));
    text(el.lastElementChild,word);
  }
}
function legend(root,isTotal=false){
  const arr=isTotal?reach:speed;
  root.replaceChildren(...arr.map((v,i)=>{
    const row=document.createElement('div'),icon=span('xm-line xm-example'),caption=span('xm-caption'),range=span('xm-range');
    mount(icon,i,isTotal);
    if(!isTotal&&i>=8)icon.classList.add('xm-rocket');
    caption.textContent=(isTotal?totals:names)[i];
    range.textContent=band(arr,i);
    icon.replaceChildren(icon.firstElementChild,caption,range);row.append(icon);
    return row;
  }));
}
// One local visual preference, independent of session samples.
function connectMotion(select){
  const storage=globalThis.chrome?.storage;
  if(!storage?.local)return;
  let selected='auto',generation=0;
  function apply(value){
    selected=['on','off'].includes(value)?value:'auto';
    if(select)select.value=selected;
    const html=document.documentElement;
    if(!html)return;
    if(selected==='auto')delete html.dataset.xmMotion;
    else html.dataset.xmMotion=selected;
  }
  if(!document.documentElement)document.addEventListener('DOMContentLoaded',()=>apply(selected),{once:true});
  storage.onChanged.addListener((changes,area)=>{
    if(area==='local'&&changes.xmMotion){generation++;apply(changes.xmMotion.newValue)}
  });
  storage.local.get('xmMotion').then(saved=>{if(!generation)apply(saved.xmMotion)}).catch(()=>{});
  if(select)select.addEventListener('change',async()=>{
    const previous=selected;
    generation++;
    apply(select.value);
    try{await storage.local.set({xmMotion:selected})}
    catch{
      apply(previous);
      document.getElementById('note').textContent='动效设置未保存，请重新打开扩展。';
    }
  });
}
return {connectMotion,names,totals,speedRange,reachRange,speedBand,reachBand,showSpeed,showTotal,legend};
})();
