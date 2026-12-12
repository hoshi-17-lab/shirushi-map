// ふり返り（水彩）と、日ごとの再生動画の保存
(function(){
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=G.esc;
const FONT="'M PLUS Rounded 1c','Hiragino Maru Gothic ProN',sans-serif";
const ease=p=>p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// いま選んでいる期間の記録だけ
const inPeriod=(D,rs)=>rs.filter(r=>r.date>=D.settings.start&&r.date<=D.settings.end);
const sortRecs=rs=>[...rs].filter(r=>r.place&&r.place.lat!=null).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.at||0)-(b.at||0));

// よく出たことば（Intl.Segmenter で単語に分けて数える）
const STOP=new Set('した する して いる ある なる こと もの ため よう これ それ あれ ここ そこ から まで けど ので ても でも って だった です ます まし また とても すごく ちょっと 今日 きょう 少し たち'.split(' '));
function topWords(rs,n=4){if(!window.Intl||!Intl.Segmenter)return[];const seg=new Intl.Segmenter('ja',{granularity:'word'});const c={};
  rs.forEach(r=>{for(const w of seg.segment(r.memo||'')){const t=w.segment.trim();if(!w.isWordLike||t.length<2||STOP.has(t)||/^[\d０-９+\-.]+$/.test(t)||/^[ぁ-ん]+$/.test(t))continue;c[t]=(c[t]||0)+1}});
  return Object.entries(c).filter(e=>e[1]>1).sort((a,b)=>b[1]-a[1]).slice(0,n).map(e=>e[0])}
function stats(D,rs){return {n:rs.length,places:new Set(rs.map(r=>G.placeKey(r.place))).size,mems:rs.filter(r=>r.kind==='mem').length,words:topWords(rs),days:G.dayIndex(D.settings.end,D.settings.start)+1}}

// ================= ふり返り =================
const Review={};window.Review=Review;
Review.stop=()=>{clearTimeout(Review.timer);Review.timer=null};
Review.page=function(App){const D=App.store.D;const el=$('#v-rev');const rs=sortRecs(inPeriod(D,D.records));const S=stats(D,rs);
  el.innerHTML=`<div class="wc"><div class="wchd"><b>${esc(D.settings.periodName||'')}</b><span id="wc-cnt" class="mut"></span></div><svg id="wc" viewBox="0 0 640 420" width="100%"></svg>
  <div id="wc-feed"></div><div id="wc-end"><b>${S.days}日間、おつかれさま</b><div class="nums"><div><span>記録</span><b>${S.n}</b></div><div><span>場所</span><b>${S.places}</b></div><div><span>思い出</span><b>${S.mems}</b></div></div>${S.words.length?`<div class="mut">よく出たことば：${S.words.map(esc).join('・')}</div>`:''}</div></div>
  <div class="btns" style="margin-top:12px"><button id="wc-play"><i class="ti ti-player-play" aria-hidden="true"></i>ふり返りを再生</button></div>
  <div class="hint" style="margin-top:8px">やったこと＝目標の色（目標なしはクリーム色）、思い出＝マークの色か選んだ色でにじみます。</div>`;
  Review.draw(App,rs,rs.length);$('#wc-end').style.opacity=rs.length?1:0;$('#wc-cnt').textContent=G.md(D.settings.start)+' 〜 '+G.md(D.settings.end);
  if(!rs.length)$('#wc-feed').innerHTML=`<div class="hint">${esc(D.settings.periodName)}（${G.md(D.settings.start)}〜${G.md(D.settings.end)}）の記録がたまると、ここに水彩の絵ができていきます</div>`;
  $('#wc-play').onclick=()=>Review.play(App,rs)};
Review.view=function(rs){// 表示範囲：記録の8割が入るように（遠くの1件で全体が小さくならないように）
  if(!rs.length){const c=G.xy({lat:35.69,lng:139.70});return {x:c[0]-320,y:c[1]-210,w:640,h:420}}
  const pts=rs.map(r=>G.xy(r.place));const xs=pts.map(p=>p[0]).sort((a,b)=>a-b),ys=pts.map(p=>p[1]).sort((a,b)=>a-b);const q=(a,f)=>a[Math.min(a.length-1,Math.max(0,Math.round((a.length-1)*f)))];
  const lo=rs.length>8?.1:0,hi=1-lo;const x0=q(xs,lo),x1=q(xs,hi),y0=q(ys,lo),y1=q(ys,hi);let w=Math.max(300,(x1-x0)*1.5),h=Math.max(w*420/640,(y1-y0)*1.6);w=h*640/420;
  return {x:(x0+x1)/2-w/2,y:(y0+y1)/2-h/2,w,h}};
Review.draw=function(App,rs,n,animFrom=1e9){const v=Review.view(rs);const sx=640/v.w;const P=r=>{const [x,y]=G.xy(r.place);return [(x-v.x)*sx,(y-v.y)*sx]};
  const conv=ls=>ls.map(l=>'M'+l.map(q=>((q[0]-v.x)*sx).toFixed(1)+','+((q[1]-v.y)*sx).toFixed(1)).join('L')).join('');
  const coast=G.geo.jpCoast.length?`<path d="${conv(G.geo.jpCoast)}" fill="none" stroke="#C9D9E6" stroke-width="1.2"/><path d="${conv(G.geo.jpInner)}" fill="none" stroke="#D3D1C7" stroke-width="1" stroke-dasharray="5 4"/>`:'';
  const blob=(r,i,anim)=>{let [x,y]=P(r);const c=App.recColor(r);const ox=((i*37)%9-4)*2.2,oy=((i*53)%9-4)*2.2;const rad=14+((r.memo||'').length%5)*2.5;
    x=clamp(x,-40,680);y=clamp(y,-40,460);const pl=c===G.PLAIN;return `<g${anim?' class="bl"':''}><circle cx="${x+ox}" cy="${y+oy}" r="${rad}" fill="${c}" fill-opacity="${pl?.62:.34}"/><circle cx="${x+ox*.5}" cy="${y+oy*.5}" r="${rad*.45}" fill="${c}" fill-opacity="${pl?.4:.25}"/></g>`};
  $('#wc').innerHTML=`<defs><filter id="wcf" x="-60%" y="-60%" width="220%" height="220%"><feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="3" seed="5"/><feDisplacementMap in="SourceGraphic" scale="16"/><feGaussianBlur stdDeviation="1.6"/></filter><filter id="pp" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="1"/><feColorMatrix type="matrix" values="0 0 0 0 .5  0 0 0 0 .45  0 0 0 0 .38  0 0 0 .07 0"/></filter></defs>
  <rect width="640" height="420" fill="#FBFAF6"/><rect width="640" height="420" filter="url(#pp)"/>${coast}<g filter="url(#wcf)" style="mix-blend-mode:multiply">${rs.slice(0,n).map((r,i)=>blob(r,i,i>=animFrom)).join('')}</g><g id="wc-lab"></g>`;return P};
Review.play=function(App,rs){Review.stop();if(!rs.length){App.toast('まだ記録がありません');return}const D=App.store.D;
  $('#wc-end').style.opacity=0;const feed=$('#wc-feed');feed.innerHTML='';Review.draw(App,rs,0);
  const start=[D.settings.start,rs[0].date].sort()[0];const last=rs[rs.length-1].date;let day=start,i=0;
  const tick=()=>{$('#wc-cnt').textContent=G.dayLabel(day,D.settings);const st=i;while(i<rs.length&&rs[i].date===day)i++;
    if(i>st){const P=Review.draw(App,rs,i,st);const r=rs[i-1];const [x,y]=P(r);$('#wc-lab').innerHTML=`<text x="${clamp(x,30,610)}" y="${clamp(y-22,14,410)}" text-anchor="middle" font-size="12" fill="#5F5E5A" class="fin">${esc(r.place.name)}</text>`;
      for(let j=st;j<i;j++){const d=document.createElement('div');d.className='fin';d.innerHTML=`<span class="mut">${G.md(rs[j].date)}</span> ${esc(rs[j].memo||rs[j].place.name)}`;feed.appendChild(d)}while(feed.children.length>3)feed.removeChild(feed.firstChild)}
    if(day>=last){Review.timer=setTimeout(()=>{$('#wc-lab').innerHTML='';feed.innerHTML='';$('#wc-cnt').textContent=G.md(D.settings.start)+' 〜 '+G.md(D.settings.end);$('#wc-end').style.opacity=1},900);return}
    day=G.addDays(day,1);Review.timer=setTimeout(tick,i>st?560:80)};tick()};

// ================= 動画 =================
const Video={};window.Video=Video;
const SIZES={v:[1080,1920],s:[1080,1080],h:[1920,1080]};
Video.sheet=function(App){const st=App.store;if(!sortRecs(inPeriod(st.D,st.D.records)).length){App.toast(`${st.D.settings.periodName}の記録がまだありません`);return}
  App.open(`<h3>再生を動画で保存</h3>
  <div class="row2"><label class="lbl">形<select id="v-fmt"><option value="v">縦長 9:16（ストーリー向け）</option><option value="s">正方形 1:1</option><option value="h">横長 16:9</option></select></label>
  <label class="lbl">速さ<select id="v-spd"><option value="0.8">ゆっくり</option><option value="0.5" selected>ふつう</option><option value="0.3">はやい</option></select></label></div>
  ${st.friends.length?'<label class="check"><input type="checkbox" id="v-fr">友達の場所も入れる</label>':''}
  <div class="vwrap"><canvas id="v-cv"></canvas></div><div class="hint" id="v-st">「動画を保存」を押すと、再生しながら録画して、終わるとファイルが保存されます。録画中はこの画面を表示したままにしてください。</div>
  <div class="actions"><button id="v-pv"><i class="ti ti-player-play" aria-hidden="true"></i>プレビュー</button><button class="main" id="v-rec"><i class="ti ti-video" aria-hidden="true"></i>動画を保存</button></div>`,root=>{
    const cv=$('#v-cv',root);let busy=false,stopped=false;App.onClose=()=>{stopped=true};
    const mk=()=>new Maker(cv,App,{fmt:$('#v-fmt',root).value,sp:+$('#v-spd',root).value,friends:!!($('#v-fr',root)||{}).checked});
    let M=mk();M.render(M.T.total);
    const ready=document.fonts.load(`700 30px 'M PLUS Rounded 1c'`).catch(()=>{}).then(()=>{if(!busy){M=mk();M.render(M.T.total)}});
    $$('select,input',root).forEach(e=>e.onchange=()=>{if(!busy){M=mk();M.render(M.T.total)}});
    const btns=on=>{$('#v-pv',root).disabled=$('#v-rec',root).disabled=on;busy=on};
    const play=done=>{const t0=performance.now();const loop=now=>{if(stopped)return;const t=(now-t0)/1000;M.render(Math.min(t,M.T.total));if(t<M.T.total)requestAnimationFrame(loop);else done()};requestAnimationFrame(loop)};
    $('#v-pv',root).onclick=async()=>{await ready;M=mk();btns(true);play(()=>btns(false))};
    $('#v-rec',root).onclick=async()=>{await ready;M=mk();const msg=$('#v-st',root);
      const mime=['video/mp4;codecs=avc1.640028','video/mp4;codecs=avc1.42E01E','video/mp4','video/webm;codecs=vp9','video/webm'].find(m=>window.MediaRecorder&&MediaRecorder.isTypeSupported(m));
      if(!mime||!cv.captureStream){msg.textContent='このブラウザでは録画できません。パソコンのChromeで開いてください。';return}
      btns(true);const rec=new MediaRecorder(cv.captureStream(30),{mimeType:mime,videoBitsPerSecond:10e6});const chunks=[];
      rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
      rec.onstop=()=>{btns(false);if(stopped)return;const type=mime.split(';')[0];const blob=new Blob(chunks,{type});const ext=type==='video/mp4'?'mp4':'webm';const url=URL.createObjectURL(blob);
        const name=`haruyasumi-map-${G.today()}.${ext}`;const a=document.createElement('a');a.href=url;a.download=name;a.click();
        msg.innerHTML=`保存しました（${ext.toUpperCase()}・${(blob.size/1048576).toFixed(1)}MB）。ダウンロードを確かめてください。保存されていなければ <a href="${url}" download="${name}">ここから保存</a>`};
      msg.textContent=`録画中…（約${Math.round(M.T.total)}秒）この画面を表示したままにしてください`;rec.start(500);play(()=>setTimeout(()=>rec.stop(),300))};
  })};

class Maker{
  constructor(cv,App,o){this.App=App;this.cv=cv;this.ctx=cv.getContext('2d');[this.W,this.H]=SIZES[o.fmt];cv.width=this.W;cv.height=this.H;this.U=Math.min(this.W,this.H)/360;this.SP=o.sp;
    const D=App.store.D;this.D=D;this.recs=sortRecs(inPeriod(D,D.records));this.fr=o.friends?App.store.friends.filter(f=>f.place):[];this.fcol=App.map.friendColors();this.T=this.build()}
  fitTo(rs,minD){const W=this.W,H=this.H;const pts=rs.map(r=>G.xy(r.place));const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);let w=Math.max((x1-x0)*1.5,minD),h=Math.max((y1-y0)*1.7,minD);
    if(w/h<W/H)w=h*W/H;else h=w*H/W;return {x:(x0+x1)/2-w/2,y:(y0+y1)/2-h/2+h*0.04,w,h}}
  build(){const ME=this.recs,SP=this.SP;const days=[...new Set(ME.map(r=>r.date))];const T={phases:[],segs:[],blooms:[]};let t=1.6,prev=null;const seen=[];
    T.startCam=this.fitTo([ME[0]],420);let prevCam=T.startCam;
    days.forEach(d=>{const es=ME.filter(r=>r.date===d);seen.push(...es);const cam=this.fitTo(seen.slice(-3),420);
      // 遠い移動（海外など）は飛ぶ時間を長めに
      const far=Math.hypot(cam.x-prevCam.x,cam.y-prevCam.y)>prevCam.w*3;const ph={d,es,flyS:t,flyE:t+(far?2.2:1.0)*SP,from:prevCam,to:cam,far};t=ph.flyE;
      es.forEach(r=>{const k=G.placeKey(r.place);if(prev&&prev.k!==k){const seg=this.makeSeg(prev.r,r,cam,t);T.segs.push(seg);t=seg.end}prev={k,r};T.blooms.push({r,t});t+=0.45*SP});
      t+=1.3*SP;ph.end=t;prevCam=cam;T.phases.push(ph)});
    T.finalCam=this.fitTo([...ME,...this.fr],420);T.finalS=t;t+=1.8;T.sumS=t;t+=3.2;T.total=t;return T}
  makeSeg(a,b,cam,t0){const pa=G.xy(a.place),pb=G.xy(b.place);const sc=this.W/cam.w;const pts=G.stepPoints(pa,pb,11*this.U/sc,44);const n=pts.length+1;const s=Math.min(0.16,2.2/n)*this.SP;return {pts,start:t0,s,end:t0+n*s}}
  lerp(a,b,p,far){const e=ease(clamp(p,0,1));let w=a.w+(b.w-a.w)*e;if(far){const peak=Math.max(a.w,b.w,Math.hypot(b.x-a.x,b.y-a.y)*1.3);w+=(peak-w)*Math.sin(Math.PI*clamp(p,0,1))}const h=w*a.h/a.w;
    const cx=a.x+a.w/2+((b.x+b.w/2)-(a.x+a.w/2))*e,cy=a.y+a.h/2+((b.y+b.h/2)-(a.y+a.h/2))*e;return {x:cx-w/2,y:cy-h/2,w,h}}
  camAt(t){const T=this.T;if(t>=T.finalS)return this.lerp(T.phases[T.phases.length-1].to,T.finalCam,(t-T.finalS)/1.8,true);let cam=T.startCam;
    for(const ph of T.phases){if(t<ph.flyS)break;cam=t<ph.flyE?this.lerp(ph.from,ph.to,(t-ph.flyS)/(ph.flyE-ph.flyS),ph.far):ph.to}return cam}
  render(t){const {ctx,W,H,U,T}=this;const cam=this.camAt(t);const sc=W/cam.w;const S=p=>[(p[0]-cam.x)*sc,(p[1]-cam.y)*sc];const I=G.INK;
    const poly=(ls)=>{ctx.beginPath();ls.forEach(l=>l.forEach((q,i)=>{const p=S(q);i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])}));ctx.stroke()};
    ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle=G.PAPER;ctx.fillRect(0,0,W,H);ctx.lineJoin='round';ctx.lineCap='round';
    const D=Math.min(cam.w,cam.h);
    const wo=clamp((D-5000)/9000,0,1)*.9;if(wo>.01&&G.geo.world.length){ctx.globalAlpha=wo;ctx.strokeStyle='#B9CCDD';ctx.lineWidth=U;poly(G.geo.world)}
    const co=clamp((D-400)/700,0,1)*.9;if(co>.01&&G.geo.jpCoast.length){ctx.globalAlpha=co;ctx.strokeStyle='#9FB8CF';ctx.lineWidth=1.3*U;poly(G.geo.jpCoast)}
    const po=clamp((D-480)/620,0,1)*(1-clamp((D-40000)/50000,0,1))*.8;if(po>.01&&G.geo.jpInner.length){ctx.globalAlpha=po;ctx.strokeStyle='#B4B2A9';ctx.lineWidth=1.2*U;ctx.setLineDash([6*U,4*U]);poly(G.geo.jpInner);ctx.setLineDash([]);
      ctx.fillStyle='#B4B2A9';ctx.font=`500 ${11*U}px ${FONT}`;ctx.textAlign='center';G.geo.prefNames.forEach(n=>{const p=S([n.x,n.y]);if(p[0]>-50&&p[0]<W+50&&p[1]>-50&&p[1]<H+50)ctx.fillText(n.name,p[0],p[1])})}
    const de=1-clamp((D-6000)/6000,0,1);if(de>.01){ctx.globalAlpha=de;ctx.strokeStyle='#C9C6BC';ctx.lineWidth=1.8*U;poly([G.DECOR.yamanote]);ctx.lineWidth=1.1*U;ctx.setLineDash([5*U,3*U]);poly([G.DECOR.chuo]);ctx.setLineDash([]);ctx.strokeStyle='#B5D4F4';ctx.lineWidth=3*U;poly([G.DECOR.tama])}
    ctx.globalAlpha=1;
    // 友達（最後にまとめて出る）
    if(this.fr.length&&t>=T.finalS){ctx.globalAlpha=clamp((t-T.finalS)/1.2,0,1);this.fr.forEach(r=>{const p=S(G.xy(r.place));const c=this.fcol[r.owner]||'#B5651D';ctx.beginPath();ctx.arc(p[0],p[1],6*U,0,Math.PI*2);ctx.setLineDash([3*U,2*U]);ctx.strokeStyle=c;ctx.lineWidth=U*.9;ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.arc(p[0],p[1],1.6*U,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()});ctx.globalAlpha=1}
    // 足あと
    let latest=-1;T.segs.forEach((g,i)=>{if(g.start<=t)latest=i});let walker=null;
    T.segs.forEach((g,i)=>{if(g.start>t)return;const o=i===latest?1:Math.max(.2,.65-(latest-i)*.05);
      g.pts.forEach((q,j)=>{const at=g.start+(j+1)*g.s;if(at>t)return;const age=t-at;const pop=age<.3?.4+.6*(age/.3):1;const p=S(q);const ang=q[2],side=q[3];
        ctx.save();ctx.globalAlpha=o*Math.min(1,age/.15+.3);ctx.translate(p[0]-Math.sin(ang)*3*U*side,p[1]+Math.cos(ang)*3*U*side);ctx.rotate(ang+Math.PI/2);ctx.scale(U*pop*.95,U*pop*.95);ctx.fillStyle=I;
        ctx.beginPath();ctx.ellipse(0,-1,1.7,2.6,0,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.ellipse(0,2.8,1.2,1.3,0,0,Math.PI*2);ctx.fill();ctx.restore();if(i===latest&&t<g.end)walker=p})});
    // 場所とマーク
    const shown=T.blooms.filter(b=>b.t<=t);const groups={};shown.forEach(b=>{const k=G.placeKey(b.r.place);(groups[k]=groups[k]||[]).push(b)});
    Object.values(groups).forEach(arr=>{const p=S(G.xy(arr[0].r.place));const last=arr[arr.length-1];const age=t-last.t;const grow=age<.5?ease(age/.5):1;const r=(5+Math.min(arr.length,6)*1.3)*U*(arr.length===1?grow:1);
      ctx.beginPath();ctx.arc(p[0],p[1],Math.max(r,.1),0,Math.PI*2);ctx.fillStyle='rgba(47,75,124,.12)';ctx.fill();ctx.strokeStyle=I;ctx.lineWidth=U*.9;ctx.stroke();
      ctx.beginPath();ctx.arc(p[0],p[1],1.8*U,0,Math.PI*2);ctx.fillStyle='#3A3A3A';ctx.fill();
      const marks=[];arr.forEach(b=>{if(b.r.mark&&!marks.includes(b.r.mark))marks.push(b.r.mark)});
      marks.forEach((m,i)=>{const b=arr.find(x=>x.r.mark===m);const a=t-b.t;G.markCanvas(ctx,m,p[0]+r*.9+i*13*U,p[1]-r*.9,U*.95*(a<.5?ease(a/.5):1))});
      if(age<1.6&&t<T.finalS){ctx.globalAlpha=age<.3?age/.3:age>1.2?(1.6-age)/.4:1;ctx.fillStyle='#5F5E5A';ctx.font=`500 ${10*U}px ${FONT}`;ctx.textAlign='center';ctx.fillText(arr[0].r.place.name,p[0],p[1]+r+13*U);ctx.globalAlpha=1}});
    // 名札
    let tag=walker;if(!tag&&shown.length)tag=S(G.xy(shown[shown.length-1].r.place));const name=this.D.settings.name||'わたし';
    if(tag&&t<T.sumS){ctx.save();ctx.translate(tag[0],tag[1]);ctx.font=`700 ${10.5*U}px ${FONT}`;const w=Math.max(52*U,ctx.measureText(name).width+20*U);ctx.fillStyle=I;ctx.beginPath();ctx.roundRect(-w/2,-33*U,w,18*U,9*U);ctx.fill();
      ctx.strokeStyle=I;ctx.lineWidth=.8*U;ctx.beginPath();ctx.moveTo(0,-15*U);ctx.lineTo(0,-5*U);ctx.stroke();ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(name,0,-24*U);ctx.restore();ctx.textBaseline='alphabetic'}
    // 見出し
    const pad=16*U,st=this.D.settings;ctx.textAlign='left';ctx.fillStyle='#3A3A3A';ctx.font=`700 ${15*U}px ${FONT}`;ctx.fillText(st.periodName||'',pad,pad+14*U);
    let ph=null;for(const p of T.phases)if(t>=p.flyS)ph=p;ctx.textAlign='right';ctx.fillStyle='#888780';ctx.font=`500 ${11*U}px ${FONT}`;
    ctx.fillText(t>=T.finalS?`${G.md(st.start)} 〜 ${G.md(st.end)}`:ph?G.dayLabel(ph.d,st):G.md(st.start)+' 〜',W-pad,pad+13*U);
    // 字幕
    if(ph&&t<T.finalS){ctx.globalAlpha=clamp((t-ph.flyS)/.35,0,1);const lines=ph.es.slice(0,4);const lh=17*U;const ch=lines.length*lh+18*U;const cy=H-pad-ch;
      ctx.fillStyle='rgba(255,255,255,.94)';ctx.strokeStyle='#E5E3DC';ctx.lineWidth=U;ctx.beginPath();ctx.roundRect(pad,cy,W-pad*2,ch,12*U);ctx.fill();ctx.stroke();
      lines.forEach((r,i)=>{let x=pad+14*U;const y=cy+14*U+lh*i+8*U;ctx.textAlign='left';if(r.mark){G.markCanvas(ctx,r.mark,x+6*U,y-4*U,U*.9);x+=18*U}
        ctx.fillStyle='#3A3A3A';ctx.font=`700 ${11.5*U}px ${FONT}`;ctx.fillText(r.place.name,x,y);x+=ctx.measureText(r.place.name).width+8*U;
        ctx.fillStyle=r.kind==='mem'?'#BA7517':'#888780';ctx.font=`500 ${9.5*U}px ${FONT}`;const kd=r.kind==='mem'?'思い出':'やったこと';ctx.fillText(kd,x,y);x+=ctx.measureText(kd).width+8*U;
        ctx.fillStyle='#5F5E5A';ctx.font=`500 ${11*U}px ${FONT}`;let m=r.memo||'';const maxW=W-pad-14*U-x;while(m&&ctx.measureText(m).width>maxW)m=m.slice(0,-2)+'…';ctx.fillText(m,x,y)});ctx.globalAlpha=1}
    // まとめ
    if(t>=T.sumS){const S2=stats(this.D,this.recs);ctx.globalAlpha=clamp((t-T.sumS)/.8,0,1);const cw=Math.min(W-pad*2,300*U),chh=92*U,cx=(W-cw)/2,cy=H-pad-chh;
      ctx.fillStyle='rgba(255,255,255,.96)';ctx.strokeStyle='#E5E3DC';ctx.lineWidth=U;ctx.beginPath();ctx.roundRect(cx,cy,cw,chh,14*U);ctx.fill();ctx.stroke();
      ctx.textAlign='center';ctx.fillStyle='#3A3A3A';ctx.font=`700 ${14*U}px ${FONT}`;ctx.fillText(`${S2.days}日間、おつかれさま`,W/2,cy+28*U);
      [['記録',S2.n],['場所',S2.places],['思い出',S2.mems]].forEach((m,i)=>{const x=cx+cw*(i+.5)/3;ctx.fillStyle='#888780';ctx.font=`500 ${9.5*U}px ${FONT}`;ctx.fillText(m[0],x,cy+52*U);ctx.fillStyle='#3A3A3A';ctx.font=`700 ${16*U}px ${FONT}`;ctx.fillText(String(m[1]),x,cy+75*U)});ctx.globalAlpha=1}}
}
})();
