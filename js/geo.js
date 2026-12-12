// 地図の座標・地形データ・マークの絵
(function(){
const G={};
// 東京の緯度で縦横比をそろえた正距円筒図法（1度 = 経度1500 / 緯度1847）
G.X=l=>(l-139.555)*1500;G.Y=a=>(35.765-a)*1847;
G.xy=p=>[G.X(p.lng),G.Y(p.lat)];
G.dist=(a,b)=>{const R=6371000,t=Math.PI/180;const dLat=(b.lat-a.lat)*t,dLng=(b.lng-a.lng)*t;
  const h=Math.sin(dLat/2)**2+Math.cos(a.lat*t)*Math.cos(b.lat*t)*Math.sin(dLng/2)**2;return 2*R*Math.asin(Math.sqrt(h))};
G.placeKey=p=>p.name+'@'+(+p.lat).toFixed(3)+','+(+p.lng).toFixed(3);

G.INK='#2F4B7C';G.PAPER='#FBFAF6';
G.MK={star:['お気に入り','#EF9F27'],heart:['大切','#D4537E'],flower:['花・季節','#ED93B1'],cup:['カフェ','#993C1D'],book:['勉強','#378ADD'],food:['ごはん','#444441'],cam:['写真','#5F5E5A'],mt:['景色','#1D9E75']};
G.WA=[['桜','#E8A0B4'],['珊瑚','#E5816A'],['柿','#E08A3C'],['山吹','#E8B23A'],['若草','#9BBF5A'],['抹茶','#6E9A4E'],['青磁','#6FB3A8'],['水色','#7FB5DE'],['群青','#4466AA'],['藤','#9A86C8'],['葡萄','#7A4E7E'],['栗','#8A6248']];
G.OLD_COLORS=[['青','#378ADD'],['すみれ','#7F77DD'],['緑','#1D9E75'],['朱','#D85A30'],['ピンク','#D4537E'],['黄土','#BA7517'],['深緑','#0F6E56'],['墨','#5F5E5A']];
G.COLOR_NAMES=Object.fromEntries([...G.WA,...G.OLD_COLORS].map(([n,c])=>[c,n]));
G.GOAL_COLORS=[...G.WA,...G.OLD_COLORS].map(x=>x[1]);
G.PLAIN='#E6D3A3';
G.FRIEND_COLORS=['#B5651D','#7A4E9A','#2E7D6B','#B0435E','#56709A'];

// 候補に出す場所（GPSで近い場所を探す・一覧から選ぶ）
G.LANDMARKS=[['渋谷',35.658,139.7016],['新宿',35.6896,139.7006],['池袋',35.7295,139.7109],['東京駅',35.6812,139.7671],['上野',35.7138,139.7773],['秋葉原',35.6984,139.7731],['御茶ノ水',35.6993,139.7651],['神保町',35.6959,139.7576],['本郷',35.7100,139.7600],['谷中',35.7266,139.7665],['浅草',35.7118,139.7966],['押上',35.7101,139.8136],['清澄白河',35.6825,139.7988],['銀座',35.6717,139.7650],['有楽町',35.6750,139.7630],['品川',35.6285,139.7388],['目黒',35.6339,139.7157],['恵比寿',35.6467,139.7101],['中目黒',35.6440,139.6990],['代官山',35.6481,139.7033],['表参道',35.6652,139.7123],['原宿',35.6702,139.7027],['六本木',35.6628,139.7313],['麻布十番',35.6563,139.7362],['四ツ谷',35.6860,139.7302],['飯田橋',35.7020,139.7450],['高田馬場',35.7126,139.7038],['早稲田',35.7056,139.7187],['目白',35.7212,139.7066],['中野',35.7058,139.6658],['高円寺',35.7053,139.6497],['荻窪',35.7046,139.6200],['吉祥寺',35.7030,139.5800],['三鷹',35.7027,139.5607],['国分寺',35.7006,139.4803],['立川',35.6980,139.4140],['八王子',35.6556,139.3389],['高尾山',35.6251,139.2437],['下北沢',35.6613,139.6680],['三軒茶屋',35.6436,139.6713],['自由が丘',35.6077,139.6688],['二子玉川',35.6115,139.6268],['大井町',35.6065,139.7348],['お台場',35.6270,139.7759],['豊洲',35.6550,139.7964],['月島',35.6630,139.7840],['北千住',35.7493,139.8048],['赤羽',35.7779,139.7210],['練馬',35.7377,139.6543],['横浜',35.4658,139.6224],['みなとみらい',35.4564,139.6317],['中華街',35.4437,139.6460],['鎌倉',35.3192,139.5503],['江ノ島',35.2999,139.4800],['川越',35.9251,139.4858],['大宮',35.9063,139.6239],['浦和',35.8587,139.6574],['千葉',35.6130,140.1135],['舞浜',35.6366,139.8835],['柏',35.8620,139.9710]].map(a=>({name:a[0],lat:a[1],lng:a[2]}));
G.nearest=(p,list)=>{let best=null,bd=1e12;list.forEach(x=>{const d=G.dist(p,x);if(d<bd){bd=d;best=x}});return best?{item:best,d:bd}:null};

// 目印の線（山手線・中央線・多摩川）
const P=a=>[G.X(a[1]),G.Y(a[0])];
G.DECOR={
  yamanote:[[35.681,139.767],[35.692,139.771],[35.698,139.773],[35.714,139.777],[35.728,139.771],[35.738,139.761],[35.736,139.747],[35.733,139.739],[35.731,139.729],[35.729,139.711],[35.721,139.706],[35.712,139.704],[35.701,139.700],[35.690,139.700],[35.683,139.702],[35.670,139.703],[35.658,139.702],[35.647,139.710],[35.634,139.716],[35.626,139.724],[35.620,139.728],[35.629,139.739],[35.636,139.741],[35.646,139.748],[35.656,139.757],[35.666,139.758],[35.675,139.763],[35.681,139.767]].map(P),
  chuo:[[35.681,139.767],[35.690,139.700],[35.703,139.580],[35.698,139.414],[35.640,139.243]].map(P),
  tama:[[35.70,139.50],[35.665,139.56],[35.60,139.64],[35.592,139.72],[35.555,139.78],[35.535,139.77]].map(P)
};

// 地形：日本の県境（jsDelivr）と世界の国境（world-atlas）
G.geo={jpCoast:[],jpInner:[],prefNames:[],world:[],loaded:false};
G.load=async function(){
  const conv=ml=>ml.coordinates.map(l=>l.map(p=>[G.X(p[0]),G.Y(p[1])]));
  const jp=fetch('https://cdn.jsdelivr.net/gh/dataofjapan/land@master/japan.topojson').then(r=>r.json()).then(t=>{
    const o=t.objects.japan;G.geo.jpCoast=conv(topojson.mesh(t,o,(a,b)=>a===b));G.geo.jpInner=conv(topojson.mesh(t,o,(a,b)=>a!==b));
    G.geo.prefNames=topojson.feature(t,o).features.map(f=>{let sx=0,sy=0,n=0,best=null,bl=0;
      const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;polys.forEach(pl=>{if(pl[0].length>bl){bl=pl[0].length;best=pl[0]}});
      best.forEach(p=>{sx+=p[0];sy+=p[1];n++});return {name:f.properties.nam_ja,x:G.X(sx/n),y:G.Y(sy/n)}})}).catch(()=>{});
  const wd=fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json').then(r=>r.json()).then(t=>{
    const o={type:'GeometryCollection',geometries:t.objects.countries.geometries.filter(g=>g.id!=='392')};
    const out=[];conv(topojson.mesh(t,o)).forEach(l=>{let cur=[];l.forEach((q,i)=>{if(i&&Math.abs(q[0]-l[i-1][0])>200000){if(cur.length>1)out.push(cur);cur=[]}cur.push(q)});if(cur.length>1)out.push(cur)});
    G.geo.world=out}).catch(()=>{});
  await Promise.all([jp,wd]);G.geo.loaded=true};
G.pathD=ls=>ls.map(l=>'M'+l.map(q=>q[0].toFixed(0)+','+q[1].toFixed(0)).join('L')).join('');

// マーク（SVG）
G.markSvg=function(t,x,y,s){const c=G.MK[t][1];const g=b=>`<g transform="translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${s})">${b}</g>`;const W='stroke="#fff" stroke-width="1.2" stroke-linejoin="round"';
switch(t){case 'star':return g(`<path d="M0,-8 L2.4,-2.6 L8,-2.4 L3.6,1.2 L5,7 L0,3.8 L-5,7 L-3.6,1.2 L-8,-2.4 L-2.4,-2.6 Z" fill="${c}" ${W}/>`);
case 'heart':return g(`<path d="M0,6 C-8,0 -7,-7 -3,-7 C-1,-7 0,-5 0,-4 C0,-5 1,-7 3,-7 C7,-7 8,0 0,6 Z" fill="${c}" ${W}/>`);
case 'flower':return g([0,72,144,216,288].map(a=>`<circle cx="${(Math.sin(a*Math.PI/180)*4).toFixed(1)}" cy="${(-Math.cos(a*Math.PI/180)*4).toFixed(1)}" r="3.4" fill="${c}" ${W}/>`).join('')+`<circle r="2.2" fill="#FAC775"/>`);
case 'cup':return g(`<path d="M-6,-2 h10 v5 a5,4 0 0 1 -10,0 Z" fill="${c}" ${W}/><path d="M4,0 a2.5,2.5 0 0 1 0,4" fill="none" stroke="${c}" stroke-width="1.6"/><path d="M-3,-5 q1,-2 0,-4 M1,-5 q1,-2 0,-4" fill="none" stroke="${c}" stroke-width="1.1" stroke-linecap="round"/>`);
case 'book':return g(`<path d="M0,-4 C-3,-6 -6,-6 -8,-5 V5 C-6,4 -3,4 0,6 C3,4 6,4 8,5 V-5 C6,-6 3,-6 0,-4 Z" fill="${c}" ${W}/><path d="M0,-4 V6" stroke="#fff" stroke-width="1"/>`);
case 'food':return g(`<path d="M0,-7 C3,-7 8,2 7,5 C6,7 -6,7 -7,5 C-8,2 -3,-7 0,-7 Z" fill="#fff" stroke="${c}" stroke-width="1.4"/><rect x="-3.5" y="1" width="7" height="5.5" rx="1" fill="${c}"/>`);
case 'cam':return g(`<rect x="-8" y="-4" width="16" height="11" rx="2.5" fill="${c}" ${W}/><rect x="-3" y="-7" width="6" height="3.5" rx="1" fill="${c}"/><circle cy="1.5" r="3.2" fill="#fff"/><circle cy="1.5" r="1.6" fill="${c}"/>`);
case 'mt':return g(`<path d="M-9,6 L-2,-5 L2,1 L4.5,-2 L9,6 Z" fill="${c}" ${W}/><path d="M-4.2,-1.5 L-2,-5 L0.2,-1.6 Z" fill="#fff"/><circle cx="5" cy="-6" r="2" fill="#EF9F27"/>`)}return ''};
G.markIcon=(t,size=26)=>`<svg width="${size}" height="${size}" viewBox="-11 -11 22 22" aria-hidden="true">${G.markSvg(t,0,0,1)}</svg>`;

// マーク（Canvas、動画用）
G.markCanvas=function(ctx,type,x,y,s){const c=G.MK[type][1];ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.lineJoin='round';ctx.lineCap='round';
  const fillW=p=>{ctx.fillStyle=c;ctx.fill(p);ctx.strokeStyle='#fff';ctx.lineWidth=1.2;ctx.stroke(p)};
  const circ=(cx,cy,r,fill,stroke)=>{const p=new Path2D();p.arc(cx,cy,r,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill(p)}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.2;ctx.stroke(p)}};
  switch(type){
  case 'star':fillW(new Path2D('M0,-8 L2.4,-2.6 L8,-2.4 L3.6,1.2 L5,7 L0,3.8 L-5,7 L-3.6,1.2 L-8,-2.4 L-2.4,-2.6 Z'));break;
  case 'heart':fillW(new Path2D('M0,6 C-8,0 -7,-7 -3,-7 C-1,-7 0,-5 0,-4 C0,-5 1,-7 3,-7 C7,-7 8,0 0,6 Z'));break;
  case 'flower':[0,72,144,216,288].forEach(a=>circ(Math.sin(a*Math.PI/180)*4,-Math.cos(a*Math.PI/180)*4,3.4,c,'#fff'));circ(0,0,2.2,'#FAC775');break;
  case 'cup':fillW(new Path2D('M-6,-2 h10 v5 a5,4 0 0 1 -10,0 Z'));ctx.strokeStyle=c;ctx.lineWidth=1.6;ctx.stroke(new Path2D('M4,0 a2.5,2.5 0 0 1 0,4'));ctx.lineWidth=1.1;ctx.stroke(new Path2D('M-3,-5 q1,-2 0,-4 M1,-5 q1,-2 0,-4'));break;
  case 'book':fillW(new Path2D('M0,-4 C-3,-6 -6,-6 -8,-5 V5 C-6,4 -3,4 0,6 C3,4 6,4 8,5 V-5 C6,-6 3,-6 0,-4 Z'));ctx.strokeStyle='#fff';ctx.lineWidth=1;ctx.stroke(new Path2D('M0,-4 V6'));break;
  case 'food':{const p=new Path2D('M0,-7 C3,-7 8,2 7,5 C6,7 -6,7 -7,5 C-8,2 -3,-7 0,-7 Z');ctx.fillStyle='#fff';ctx.fill(p);ctx.strokeStyle=c;ctx.lineWidth=1.4;ctx.stroke(p);ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(-3.5,1,7,5.5,1);ctx.fill();break}
  case 'cam':{const p=new Path2D();p.roundRect(-8,-4,16,11,2.5);fillW(p);ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(-3,-7,6,3.5,1);ctx.fill();circ(0,1.5,3.2,'#fff');circ(0,1.5,1.6,c);break}
  case 'mt':fillW(new Path2D('M-9,6 L-2,-5 L2,1 L4.5,-2 L9,6 Z'));ctx.fillStyle='#fff';ctx.fill(new Path2D('M-4.2,-1.5 L-2,-5 L0.2,-1.6 Z'));circ(5,-6,2,'#EF9F27');break}
  ctx.restore()};

// 足あとの点列（2地点をゆるい曲線で結ぶ）
G.stepPoints=function(a,b,spacing,maxN=60){const L=Math.hypot(b[0]-a[0],b[1]-a[1]);const n=Math.max(2,Math.min(maxN,Math.floor(L/spacing)));const bend=0.18;
  const c=[(a[0]+b[0])/2-(b[1]-a[1])*bend,(a[1]+b[1])/2+(b[0]-a[0])*bend];const pts=[];
  for(let j=1;j<n;j++){const t=j/n,u=1-t;const px=u*u*a[0]+2*u*t*c[0]+t*t*b[0],py=u*u*a[1]+2*u*t*c[1]+t*t*b[1];
    const tx=2*u*(c[0]-a[0])+2*t*(b[0]-c[0]),ty=2*u*(c[1]-a[1])+2*t*(b[1]-c[1]);pts.push([px,py,Math.atan2(ty,tx),j%2?1:-1])}return pts};

// 日付
G.parse=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
G.fmt=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
G.md=s=>{const d=G.parse(s);return (d.getMonth()+1)+'/'+d.getDate()};
G.dayIndex=(s,start)=>Math.round((G.parse(s)-G.parse(start))/864e5);
G.addDays=(s,n)=>{const d=G.parse(s);d.setDate(d.getDate()+n);return G.fmt(d)};
G.today=()=>G.fmt(new Date());
// 「12日目」のような表示。期間の外なら日付だけ
G.dayLabel=(d,st)=>{const i=G.dayIndex(d,st.start);return i>=0&&d<=st.end?`${G.md(d)}（${i+1}日目）`:G.md(d)};
G.esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
window.G=G;
})();
