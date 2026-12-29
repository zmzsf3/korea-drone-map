/* 3D 檢視：白模、衛星、剖面圖。按下「3D」才載入。
   建築與道路 OpenFreeMap（OpenStreetMap），地形 AWS Terrain Tiles，衛星 Esri。高度都是概略值。 */
{
const ML='https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl',DEM='https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';
const R=500,L=600,ANG='北 東北 東 東南 南 西南 西 西北'.split(' ');
const C={bg:'#f1f0ea',sea:'#cbd6d4',road:'#c2c1b8',hi:'#d2503f',near:'#e9e4d6',wall:'#c4602a',ink:'#1f2624'};
document.head.insertAdjacentHTML('beforeend',`<style>
#v3{color-scheme:light;--bg:#f7f7f2;--ink:#1f2624;--mut:#5b625f;--line:#c9cbc4;--red:#c0271b;--or:#a84a14;position:fixed;inset:0;z-index:50;background:#f1f0ea;color:var(--ink)}
#v3 button{background:var(--bg)}#v3 [aria-pressed=true]{background:var(--ink);color:var(--bg)}
#v3m,#v3s{position:absolute!important;inset:0 0 var(--h3,230px);width:100%;height:calc(100% - var(--h3,230px))}#v3s{background:var(--bg);z-index:2}
#v3s text{font:13px "Noto Sans TC",sans-serif;fill:var(--ink);paint-order:stroke;stroke:var(--bg);stroke-width:5px;stroke-linejoin:round}
#v3x{position:absolute;top:14px;right:14px;z-index:4}#v3l{position:absolute;inset:0 0 var(--h3,230px);z-index:3;display:grid;place-content:center;padding:70px 24px;text-align:center;background:#f1f0ea}
#v3p{position:absolute;left:0;right:0;bottom:0;z-index:4;background:var(--bg);border-top:1px solid var(--ink);padding:12px 16px calc(12px + env(safe-area-inset-bottom));max-height:70%;overflow:auto}#v3p>div{max-width:720px;margin:auto}
#v3h{display:flex;gap:12px;align-items:center;font:500 16px/1.4 "Noto Serif TC",serif;margin-bottom:10px}#v3h em{font:500 14px/1 "Noto Sans TC",sans-serif;padding:8px 10px;flex:none}
#v3g{display:flex;margin-bottom:8px}#v3g button{flex:1}#v3g button+button{margin-left:-1px}
#v3 .t{display:flex;align-items:baseline;justify-content:space-between}#v3 .t b{font-weight:500}#v3 .t span{font-size:28px;line-height:1.15}#v3 .t i{font:400 14px "Noto Sans TC",sans-serif}
#v3 input{display:block;width:100%;min-height:0;height:34px;padding:0;margin:0;border:0;accent-color:var(--ink)}
#v3w{margin:2px 0 4px;line-height:1.65;min-height:50px}#v3w b{font-weight:500;color:var(--red)}#v3w em{font-style:normal;font-weight:500;color:var(--or)}#v3 small{display:block;font-size:13px;line-height:1.6}
#v3 .tag{font-size:13px;line-height:1.6;background:var(--bg);border:1px solid var(--ink);padding:0 7px;white-space:nowrap}#v3 .maplibregl-ctrl-attrib{font-size:11px;letter-spacing:0}
#v3 .maplibregl-ctrl-attrib-button{min-height:0;border:0;padding:0}
</style>`);
const mx=la=>111320*Math.cos(la*Math.PI/180),my=110900,off=(p,x,y)=>[p[0]+x/mx(p[1]),p[1]+y/my];
const fc=f=>({type:'FeatureCollection',features:f}),pg=(c,p)=>({type:'Feature',properties:p,geometry:{type:'Polygon',coordinates:[c]}});
const add=(t,a)=>new Promise((ok,no)=>{const e=Object.assign(document.createElement(t),a);e.onload=ok;e.onerror=()=>{e.remove();no(Error('load'))};document.head.append(e)});
let lib;const need=()=>lib||=Promise.all([add('link',{rel:'stylesheet',href:ML+'.css'}),add('script',{src:ML+'.js'})]).catch(e=>{lib=null;throw e});
const late=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(Error('timeout')),ms))]);
// 起飛點周圍的地形，讀成高度表
const terrain=async sp=>{const n=2**14,tx=lo=>(lo+180)/360*n,ty=la=>(1-Math.asinh(Math.tan(la*Math.PI/180))/Math.PI)/2*n,a=off(sp,-760,760),b=off(sp,760,-760),T={},job=[];
 for(let x=tx(a[0])|0;x<=(tx(b[0])|0);x++)for(let y=ty(a[1])|0;y<=(ty(b[1])|0);y++)job.push((async()=>{const r=await fetch(DEM.replace('{z}',14).replace('{x}',x).replace('{y}',y));if(!r.ok)throw Error('dem');
  const i=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'}),c=document.createElement('canvas');c.width=c.height=256;const q=c.getContext('2d',{willReadFrequently:true});q.drawImage(i,0,0);T[x+'/'+y]=q.getImageData(0,0,256,256).data})());
 await Promise.all(job);
 const px=(X,Y)=>{const d=T[(X>>8)+'/'+(Y>>8)];if(!d)return null;const o=((Y&255)*256+(X&255))*4;return Math.max(0,d[o]*256+d[o+1]+d[o+2]/256-32768)};
 return p=>{const x=tx(p[0])*256-.5,y=ty(p[1])*256-.5,i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,m=px(Math.round(x),Math.round(y))??0,q=(a,b)=>px(a,b)??m;
  return(q(i,j)*(1-u)+q(i+1,j)*u)*(1-v)+(q(i,j+1)*(1-u)+q(i+1,j+1)*u)*v}};
const inPoly=(p,c)=>{let k=false;for(let i=0,j=c.length-1;i<c.length;j=i++){const[a,b]=c[i],[x,y]=c[j];if((b>p[1])!=(y>p[1])&&p[0]<(x-a)*(p[1]-b)/(y-b)+a)k=!k}return k};
const inB=(p,f)=>f.c.some(r=>inPoly(p,r[0])&&!r.slice(1).some(h=>inPoly(p,h)));

window.view3d=async({ll,head,zones,dist,back})=>{
 document.getElementById('v3')?.remove();
 document.body.insertAdjacentHTML('beforeend',`<div id="v3" role="dialog" aria-modal="true" aria-label="附近 3D"><div id="v3m"></div><svg id="v3s" role="img" aria-label="前進方向的剖面圖" hidden></svg><div id="v3l" role="status">讀取附近的地形與建築</div><button id="v3x">關閉 3D</button>
<div id="v3p"><div><div id="v3h">${head}</div><div id="v3c" hidden><div id="v3g" role="group" aria-label="顯示方式"><button data-v="white">白模</button><button data-v="sat">衛星</button><button data-v="sec">剖面圖</button></div>
<div class="t"><b>飛行高度</b><span><span class="la" id="v3a"></span> <i>公尺</i></span></div><input id="v3i" type="range" min="10" max="150" step="5" value="50" aria-label="飛行高度，從起飛點算，公尺">
<div id="v3q" hidden><div class="t"><b>前進方向</b><i id="v3d"></i></div><input id="v3e" type="range" min="0" max="355" step="5" value="0" aria-label="前進方向，度"></div>
<p id="v3w" aria-live="polite"></p></div><small>高度是概略值，可能偏低或偏高。圖上沒有樹、電線和電塔，請以現場為準。</small></div></div></div>`);
 const $=i=>document.getElementById(i),box=$('v3'),sp=[ll[1],ll[0]];let map,mk=[],view='white',gone=false,seen=true;
 const fit=()=>{box.style.setProperty('--h3',$('v3p').offsetHeight+'px');map?.resize()},ro=new ResizeObserver(fit);ro.observe($('v3p'));
 const shut=()=>{if(gone)return;gone=true;delete window.k3d;ro.disconnect();removeEventListener('keydown',key,true);removeEventListener('resize',rs);map?.remove();box.remove();back?.()},key=e=>{if(e.key=='Escape'){e.stopPropagation();shut()}};let rs=()=>{};
 addEventListener('keydown',key,true);$('v3x').onclick=shut;$('v3x').focus({preventScroll:true});
 try{
 const[,elev]=await late(Promise.all([need(),terrain(sp)]),25e3);if(gone)return;fit();
 const src=()=>({type:'geojson',data:fc([])}),ex=(id,h,b,c,o)=>({id,type:'fill-extrusion',source:id,paint:{'fill-extrusion-color':c,'fill-extrusion-height':h,'fill-extrusion-base':b,'fill-extrusion-opacity':o}});
 const pt={type:'Point',coordinates:sp},gap=['distance',pt],bh=['max',['to-number',['get','render_height'],4],3],bb=['to-number',['get','render_min_height'],0],real=['!=',['get','hide_3d'],true];
 // 同高度的建築在圖資裡是同一筆，下面會逐棟拆開。先正上方看一次，確保周圍的建築圖塊都讀到
 map=new maplibregl.Map({container:'v3m',center:sp,zoom:14,pitch:0,maxPitch:80,minZoom:12.5,maxZoom:17.5,attributionControl:{compact:true},style:{version:8,
  sources:{d:{type:'raster-dem',tiles:[DEM],encoding:'terrarium',tileSize:256,maxzoom:14,attribution:'地形 Mapzen／AWS Terrain Tiles'},o:{type:'vector',url:'https://tiles.openfreemap.org/planet',attribution:'<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © OpenMapTiles © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'},
   s:{type:'raster',tiles:['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],tileSize:256,maxzoom:17,attribution:'影像 © Esri, Maxar, Earthstar Geographics'},b:src(),zw:src(),ring:src(),dr:src()},
  layers:[{id:'bg',type:'background',paint:{'background-color':C.bg}},{id:'hs',type:'hillshade',source:'d',paint:{'hillshade-exaggeration':.45,'hillshade-shadow-color':'#8b8a80','hillshade-highlight-color':'#fff','hillshade-accent-color':'#8b8a80'}},
   {id:'w',type:'fill',source:'o','source-layer':'water',paint:{'fill-color':C.sea}},{id:'r',type:'line',source:'o','source-layer':'transportation',filter:['!=',['get','class'],'ferry'],paint:{'line-color':C.road,'line-width':['interpolate',['linear'],['zoom'],13,.8,17,5]}},
   {id:'s',type:'raster',source:'s',layout:{visibility:'none'}},
   {id:'far',type:'fill-extrusion',source:'o','source-layer':'building',minzoom:13,paint:{'fill-extrusion-color':'#fff','fill-extrusion-height':bh,'fill-extrusion-base':bb}},
   ex('b',['get','h'],['get','b'],'#fff',1),ex('ring',['get','h'],0,C.ink,.8),ex('dr',['get','h'],['get','b'],C.ink,1),ex('zw',['get','h'],0,C.wall,.34)]}});
 map.on('error',e=>{if(e.sourceId=='o')seen=false});
 const idle=()=>new Promise(ok=>map.once('idle',ok));
 await late(idle(),3e4).catch(()=>{seen=false});if(gone)return;
 if(!map.getSource('o')?.loaded?.())seen=false;
 const near=Math.min(700,Math.min(map.getContainer().clientWidth,map.getContainer().clientHeight)/2*78271.5*Math.cos(ll[0]*Math.PI/180)/2**14-8),base=elev(sp);
 const B=(seen?map.querySourceFeatures('o',{sourceLayer:'building',filter:['all',real,['<=',gap,near]]}):[]).flatMap(f=>(f.geometry.type=='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates).map(q=>({p:f.properties,q}))).map(({p,q:rs})=>{const c=[rs],a=rs[0],X=a.map(q=>q[0]),Y=a.map(q=>q[1]),x=(Math.min(...X)+Math.max(...X))/2,y=(Math.min(...Y)+Math.max(...Y))/2;
  const h=Math.max(+p.render_height||4,3);return{c,x,y,w:[Math.min(...X),Math.min(...Y),Math.max(...X),Math.max(...Y)],m:Math.hypot((x-sp[0])*mx(sp[1]),(y-sp[1])*my),f:{type:'Feature',geometry:{type:'Polygon',coordinates:rs},properties:{h,b:+p.render_min_height||0,t:elev([x,y])-base+h,n:0}}}});
 B.forEach(b=>{b.t=b.f.properties.t;b.f.properties.n=b.m<=R?1:0;b.id=b.x.toFixed(5)+b.y.toFixed(5)});
 map.setFilter('far',['all',real,['>',gap,near]]);map.getSource('b').setData(fc(B.map(b=>b.f)));
 // 薄牆沿著線切成小段，每段各自貼著地面
 const wall=(P,w,h)=>{const o=[];for(let i=1;i<P.length;i++){const[a,b]=[P[i-1],P[i]],x=(b[0]-a[0])*mx(a[1]),y=(b[1]-a[1])*my,l=Math.hypot(x,y)||1,q=[-y/l*w,x/l*w];o.push(pg([a,b,off(b,...q),off(a,...q),a],{h}))}return o};
 const circ=(c,r,n)=>Array.from({length:n+1},(_,i)=>off(c,Math.cos(i/n*2*Math.PI)*r,Math.sin(i/n*2*Math.PI)*r)),m2=p=>Math.hypot((p[0]-sp[0])*mx(sp[1]),(p[1]-sp[1])*my);
 const zw=[];for(const z of zones)for(const g of z.g){let P=[];if(g.c)P=circ([g.c[1],g.c[0]],g.r*1000,Math.max(48,Math.min(4000,Math.round(g.r*2*Math.PI*1000/35))));else g.p.forEach((q,i)=>{const e=g.p[(i+1)%g.p.length],n=Math.max(1,Math.min(4000,Math.round(Math.hypot((e[1]-q[1])*mx(q[0]),(e[0]-q[0])*my)/35)));for(let k=0;k<n;k++)P.push([q[1]+(e[1]-q[1])*k/n,q[0]+(e[0]-q[0])*k/n]);if(i==g.p.length-1)P.push([g.p[0][1],g.p[0][0]])});
  zw.push(...wall(P,8,150).filter(f=>m2(f.geometry.coordinates[0][0])<2500))}
 map.getSource('zw').setData(fc(zw));map.getSource('ring').setData(fc(wall(circ(sp,R,96),5,3)));
 const inZ=p=>zones.filter(z=>z.g.some(g=>dist([p[1],p[0]],g)<=0)),z0=new Set(inZ(sp));
 let mt=0,lo=0;for(let x=-R;x<=R;x+=20)for(let y=-R;y<=R;y+=20)if(x*x+y*y<=R*R){const e=elev(off(sp,x,y))-base;mt=Math.max(mt,e);lo=Math.min(lo,e)}
 const nb=B.filter(b=>b.m<=R),mb=Math.max(0,...nb.map(b=>b.t));
 const cube=(x,y,s,b,h)=>pg([[-s,-s],[s,-s],[s,s],[-s,s],[-s,-s]].map(q=>off(sp,x+q[0],y+q[1])),{b,h});
 const drone=a=>{const s=[cube(0,0,13,a-5,a+6)];for(const[x,y]of[[-24,-24],[24,-24],[24,24],[-24,24]])s.push(cube(x,y,14,a-2,a+2));for(let h=0;h<a-4;h+=10)s.push(cube(0,0,2,h,h+5));return fc(s)};
 const profile=d=>{const o=[],s=Math.sin(d*Math.PI/180),c=Math.cos(d*Math.PI/180);for(let m=0;m<=L;m+=5){const p=off(sp,s*m,c*m),g=elev(p)-base;let h=0;for(const b of B)if(b.f.properties.h>h&&p[0]>=b.w[0]&&p[0]<=b.w[2]&&p[1]>=b.w[1]&&p[1]<=b.w[3]&&inB(p,b))h=b.f.properties.h;o.push({m,g,h,z:inZ(p).find(z=>!z0.has(z))})}return o};
 const draw=(P,a)=>{const S=$('v3s'),W=S.clientWidth,H=S.clientHeight,top=Math.max(190,...P.map(p=>p.g+150),...P.map(p=>p.g+p.h))+25,lw=Math.min(0,...P.map(p=>p.g))-25,pl=64,st=top-lw>450?100:50,X=m=>pl+m/L*(W-pl-22),Y=v=>H-34-(v-lw)/(top-lw)*(H-34-76),ln=f=>P.map(p=>X(p.m).toFixed(1)+' '+f(p).toFixed(1)).join('L'),w=X(5)-X(0)+.6,rc=(p,t,b,c)=>t>b?`<rect x="${X(p.m)-w/2}" y="${Y(t)}" width="${w}" height="${Math.max(0,Y(b)-Y(t))}" fill="${c}"/>`:'';let s='';
  for(let v=Math.ceil(lw/st)*st;v<=top;v+=st)s+=`<path d="M${pl} ${Y(v)}H${W-22}" stroke="var(--line)"/><text x="${pl-8}" y="${Y(v)+4}" text-anchor="end">${v}</text>`;
  for(const p of P)s+=rc(p,p.g+p.h,p.g,p.g+p.h>=a?'var(--red)':'var(--mut)');
  s+=`<path d="M${X(0)} ${H-34}L${ln(p=>Y(p.g))}L${X(L)} ${H-34}Z" fill="var(--ink)" opacity=".88"/>`;for(const p of P)s+=rc(p,p.g,a,'var(--red)');
  s+=`<path d="M${ln(p=>Y(p.g+150))}" fill="none" stroke="var(--or)" stroke-dasharray="6 5"/><text x="${W-24}" y="${Y(P.at(-1).g+150)-9}" text-anchor="end" style="fill:var(--or)">離地 150 公尺上限</text>`;
  const e=P.find(p=>p.z);if(e)s+=`<path d="M${X(e.m)} 76V${H-34}" stroke="var(--or)" stroke-width="2"/><text x="${X(e.m)+(e.m>L/2?-6:6)}" y="88" text-anchor="${e.m>L/2?'end':'start'}" style="fill:var(--or)">限制區邊界</text>`;
  const F=P.find(p=>p.g+p.h>=a);s+=`<path d="M${X(0)} ${Y(a)}H${F?X(F.m):W-22}" stroke="${F?'var(--red)':'var(--ink)'}" stroke-width="2"/><path d="M${X(0)} ${Y(0)}V${Y(a)}" stroke="var(--ink)" stroke-dasharray="2 4"/><path d="M${X(0)-11} ${Y(a)}h22M${X(0)-11} ${Y(a)-3}v6M${X(0)+11} ${Y(a)-3}v6" stroke="var(--ink)" stroke-width="3"/>${F?`<circle cx="${X(F.m)}" cy="${Y(a)}" r="7" fill="none" stroke="var(--red)" stroke-width="2"/>`:''}`;
  for(let m=0;m<=L;m+=W<600?200:100)s+=`<text x="${X(m)}" y="${H-12}" text-anchor="middle">${m||'0 公尺'}</text>`;S.innerHTML=s};
 const upd=()=>{const a=+$('v3i').value,d=+$('v3e').value,w=ANG[Math.round(d/45)%8],o=[];$('v3a').textContent=a;$('v3d').textContent=`${w} ${d}°`;
  map.setPaintProperty('b','fill-extrusion-color',['case',['all',['==',['get','n'],1],['>=',['get','t'],a]],C.hi,['==',['get','n'],1],C.near,'#fff']);map.getSource('dr').setData(drone(a));
  if(!seen)o.push('<b>建築資料沒有讀到，只看得到地形。</b>');
  if(view=='sec'){const P=profile(d);draw(P,a);const F=P.find(p=>p.g+p.h>=a),n=Math.ceil((Math.max(...P.map(p=>p.g+p.h))+20)/5)*5,e=P.find(p=>p.z),v=P.find(p=>a-p.g>150);
   if(F)o.push(`<b>往${w}直飛，約 ${F.m} 公尺處會碰到${F.g>=a?'山坡':'建築'}。</b>`+(P.some(p=>n-p.g>150)?'要飛過去會超過離地 150 公尺，請換方向。':`要飛過整段，至少 ${n} 公尺（多留 20 公尺）。`));
   else o.push(`往${w}直飛 ${L} 公尺內，圖上沒有碰到地形${seen?'或建築':''}。`);
   if(e)o.push(`<em>約 ${e.m} 公尺處進入${e.z.n}。</em>`);if(v)o.push(`<em>約 ${v.m} 公尺後，離地會超過 150 公尺，要先申請核准。</em>`)}
  else{const c=nb.filter(b=>b.t>=a),k=new Set(c.map(b=>b.id)).size,h=Math.max(mt,mb);if(mt>=a)o.push(`<b>附近地勢比飛機高，最高約 ${Math.round(mt)} 公尺。</b>`);if(k)o.push(`<b>${k} 棟建築和飛機一樣高或更高（紅色）。</b>`);
   if(mt<a&&!k)o.push(`500 公尺內${seen?'最高的障礙物':'最高的地勢'}約 ${Math.round(h)} 公尺${a-h<20?'，<em>離飛機不到 20 公尺。</em>':'，低於飛機。'}`);if(a-lo>150)o.push('<em>往低處飛時，離地會超過 150 公尺。</em>')}
  $('v3w').innerHTML=o.join('')};
 const tag=(t,p,an,of)=>{const e=document.createElement('div');e.className='tag';e.textContent=t;mk.push(new maplibregl.Marker({element:e,anchor:an,offset:of}).setLngLat(p).addTo(map))};
 const setV=k=>{if(k=='sec'&&view!='sec')$('v3e').value=(Math.round(map.getBearing()/5)*5+360)%360;view=k;for(const b of $('v3g').children)b.setAttribute('aria-pressed',b.dataset.v==k);$('v3s').toggleAttribute('hidden',k!='sec');$('v3q').hidden=k!='sec';
  if(k!='sec')for(const l of['hs','w','r','s'])map.setLayoutProperty(l,'visibility',(l=='s')==(k=='sat')?'visible':'none');for(const l of['ring','dr'])map.setPaintProperty(l,'fill-extrusion-color',k=='sat'?'#fff':C.ink);fit();upd()};
 $('v3g').onclick=e=>{const k=e.target.dataset.v;if(k)setV(k)};$('v3i').oninput=$('v3e').oninput=upd;rs=()=>{fit();upd()};addEventListener('resize',rs);
 map.setTerrain({source:'d',exaggeration:1});map.setLight({anchor:'viewport',color:'#fff',intensity:.42,position:[1.3,215,38]});map.setSky({'sky-color':C.sea,'horizon-color':C.bg,'fog-color':C.bg,'sky-horizon-blend':.6,'horizon-fog-blend':.6,'fog-ground-blend':.75});
 $('v3c').hidden=false;setV('white');map.jumpTo({center:sp,zoom:innerWidth<600?14.4:15,pitch:60,bearing:0});tag('起飛點',sp,'left',[34,16]);tag('半徑 500 公尺',off(sp,0,-R),'top',[0,6]);
 if(innerWidth>800)map.addControl(new maplibregl.NavigationControl({visualizePitch:true}),'bottom-left');else{const q=box.querySelector('.maplibregl-ctrl-attrib');q?.classList.remove('maplibregl-compact-show');q?.removeAttribute('open')}
 await late(idle(),15e3).catch(()=>{});if(!gone){$('v3l').hidden=true;window.k3d={map,B,seen,near}}
 }catch(e){console.error(e);if(!gone){map?.remove();map=null;$('v3l').hidden=false;$('v3l').textContent='3D 讀取失敗。請確認網路後，關閉再試一次。'}}
};
}
