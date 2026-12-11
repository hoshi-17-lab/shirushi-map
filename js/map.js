// 地図：拡大縮小・移動・県境/国境・足あと・マーク・再生
(function(){
const ease=p=>p<.5?2*p*p:1-Math.pow(-2*p+2,2)/2;
const ramp=(v,a,b)=>Math.max(0,Math.min(1,(v-a)/(b-a)));

class MapView{
  constructor(root,app){this.app=app;this.root=root;this.svg=root.querySelector('svg');
    this.vb=null;this.upto=null;this.hl=null;this.timer=null;this.anim=null;this.lastK=0;this.showFriends=true;
    this.pointers=new Map();this.bind();new ResizeObserver(()=>this.resize()).observe(this.svg)}
  get D(){return this.app.store.D}
  win(){const m=this.D.settings.mapRange;return m&&m.from&&m.to?m:null}
  inWin(x){const w=this.win();return !w||(x.date>=w.from&&x.date<=w.to)}
  recs(){const r=[...this.D.records].filter(x=>x.place&&x.place.lat!=null&&this.inWin(x)).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.at||0)-(b.at||0));return this.upto?r.filter(x=>x.date<=this.upto):r}
  friendRecs(){if(!this.showFriends)return[];const f=this.app.store.friends.filter(x=>x.place&&this.inWin(x));return this.upto?f.filter(x=>x.date<=this.upto):f}
  size(){const r=this.svg.getBoundingClientRect();return [Math.max(1,r.width),Math.max(1,r.height)]}
  k(){return this.vb.w/this.size()[0]}
  resize(){const [cw,ch]=this.size();if(!this.vb){this.vb=this.fitTo(this.recs(),cw,ch);this.render()}else{const cx=this.vb.x+this.vb.w/2,cy=this.vb.y+this.vb.h/2;this.vb.h=this.vb.w*ch/cw;this.vb.y=cy-this.vb.h/2;this.vb.x=cx-this.vb.w/2;this.apply()}}
  fitTo(rs,cw,ch,minW){[cw,ch]=cw?[cw,ch]:this.size();minW=minW||Math.max(320,cw*0.9);
    if(!rs.length){const c=G.xy({lat:35.69,lng:139.70});const w=Math.max(minW,cw*1.1);const h=w*ch/cw;return {x:c[0]-w/2,y:c[1]-h/2,w,h}}
    const pts=rs.map(r=>G.xy(r.place));const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    let w=Math.max(minW,(x1-x0)*1.4),h=Math.max(w*ch/cw,(y1-y0)*1.5);w=h*cw/ch;return {x:(x0+x1)/2-w/2,y:(y0+y1)/2-h/2,w,h}}
  fitAll(){this.vb=this.fitTo([...this.recs(),...this.friendRecs()]);this.lastK=0;this.apply()}

  // ---- 描く ----
  render(animate){if(!this.vb)return;const k=this.k();this.lastK=k;const geo=G.geo;const s=[];const I=G.INK;
    s.push(`<rect x="-3e6" y="-3e6" width="6e6" height="6e6" fill="${G.PAPER}"/>`);
    s.push(`<g id="g-world" fill="none" stroke="#B9CCDD" stroke-width="1" vector-effect="non-scaling-stroke"><path vector-effect="non-scaling-stroke" d="${this.worldD||(this.worldD=G.pathD(geo.world))}"/></g>`);
    s.push(`<g id="g-coast"><path vector-effect="non-scaling-stroke" fill="none" stroke="#9FB8CF" stroke-width="1.3" d="${this.coastD||(this.coastD=G.pathD(geo.jpCoast))}"/></g>`);
    s.push(`<g id="g-pref"><path vector-effect="non-scaling-stroke" fill="none" stroke="#B4B2A9" stroke-width="1" stroke-dasharray="6 4" d="${this.innerD||(this.innerD=G.pathD(geo.jpInner))}"/>${geo.prefNames.map(n=>`<text x="${n.x.toFixed(0)}" y="${n.y.toFixed(0)}" text-anchor="middle" font-size="${12*k}" fill="#B4B2A9">${n.name}</text>`).join('')}</g>`);
    const pl=l=>'M'+l.map(q=>q[0].toFixed(1)+','+q[1].toFixed(1)).join('L');
    s.push(`<g id="g-decor" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${pl(G.DECOR.yamanote)}" stroke="#C9C6BC" stroke-width="2" vector-effect="non-scaling-stroke"/><path d="${pl(G.DECOR.chuo)}" stroke="#C9C6BC" stroke-width="1.2" stroke-dasharray="6 3" vector-effect="non-scaling-stroke"/><path d="${pl(G.DECOR.tama)}" stroke="#B5D4F4" stroke-width="3.5" vector-effect="non-scaling-stroke"/></g>`);
    const rs=this.recs();
    // 足あと
    const seq=[];rs.forEach(r=>{const key=G.placeKey(r.place);if(!seq.length||seq[seq.length-1].key!==key)seq.push({key,r})});
    const sd=0.42-((this.D.settings.speed||3)-1)*0.04;let walkEnd=0;const lastDay=rs.length?rs[rs.length-1].date:null;
    for(let i=1;i<seq.length;i++){const a=G.xy(seq[i-1].r.place),b=G.xy(seq[i].r.place);const last=i===seq.length-1;const nw=last&&animate&&seq[i].r.date===lastDay;
      const pts=G.stepPoints(a,b,11*k);const dd=pts.length>30?sd*30/pts.length:sd;const op=last?1:Math.max(.18,.6-(seq.length-i)*.04);
      pts.forEach((q,j)=>{const an=q[2],side=q[3];s.push(`<g ${nw?`class="walk" style="animation-delay:${(j*dd).toFixed(2)}s"`:''} opacity="${op}"><g transform="translate(${(q[0]-Math.sin(an)*3*k*side).toFixed(1)},${(q[1]+Math.cos(an)*3*k*side).toFixed(1)}) rotate(${(an*180/Math.PI+90).toFixed(0)}) scale(${k})"><ellipse cy="-1" rx="1.7" ry="2.6" fill="${I}"/><ellipse cy="2.8" rx="1.2" ry="1.3" fill="${I}"/></g></g>`)});
      if(nw)walkEnd=pts.length*dd}
    // 友達
    const fr=this.friendRecs();const fcol=this.friendColors();const fsp={};
    fr.forEach(r=>{const key=r.owner+'|'+G.placeKey(r.place);(fsp[key]=fsp[key]||[]).push(r)});
    Object.entries(fsp).forEach(([key,arr])=>{const [x,y]=G.xy(arr[0].place);const c=fcol[arr[0].owner];const rr=(4+Math.min(arr.length,6)*1.1)*k;
      s.push(`<g class="spot" data-f="${G.esc(key)}"><circle cx="${x}" cy="${y}" r="${rr+8*k}" fill="transparent"/><circle cx="${x}" cy="${y}" r="${rr}" fill="${c}" fill-opacity=".1" stroke="${c}" stroke-width="${k}" stroke-dasharray="${3*k} ${2*k}"/><circle cx="${x}" cy="${y}" r="${1.6*k}" fill="${c}"/></g>`)});
    const lastBy={};fr.forEach(r=>{if(!lastBy[r.owner]||lastBy[r.owner].date<=r.date)lastBy[r.owner]=r});
    // 自分の場所
    const spots={};rs.forEach(r=>{const key=G.placeKey(r.place);(spots[key]=spots[key]||[]).push(r)});
    Object.entries(spots).forEach(([key,arr])=>{const [x,y]=G.xy(arr[0].place);const fresh=animate&&arr.every(r=>r.date===lastDay);const rr=(5+Math.min(arr.length,6)*1.3)*k;
      const marks=[...new Set(arr.map(r=>r.mark).filter(Boolean))];
      let g=`<circle cx="${x}" cy="${y}" r="${rr+8*k}" fill="transparent"/><circle cx="${x}" cy="${y}" r="${rr}" fill="${I}" fill-opacity=".12" stroke="${I}" stroke-width="${k}"/><circle cx="${x}" cy="${y}" r="${2*k}" fill="#3A3A3A"/>`;
      marks.forEach((m,i)=>{g+=G.markSvg(m,x+rr*0.9+i*13*k,y-rr*0.9,k)});
      if(this.hl===key)g+=`<circle class="pulse" cx="${x}" cy="${y}" r="${rr+6*k}" fill="none" stroke="#EF9F27" stroke-width="${2.2*k}"/>`;
      s.push(`<g class="spot${fresh?' walk':''}" data-k="${G.esc(key)}" style="${fresh?`animation-delay:${walkEnd.toFixed(2)}s`:''}">${g}</g>`)});
    // 名札
    const tag=(x,y,name,c,cls,delay)=>{const w=Math.max(44,name.length*11+18);return `<g class="${cls||''}" style="${delay?`animation-delay:${delay}s`:''};pointer-events:none" transform="translate(${x},${y}) scale(${k})"><rect x="${-w/2}" y="-31" width="${w}" height="17" rx="8.5" fill="${c}"/><line x1="0" y1="-14" x2="0" y2="-5" stroke="${c}" stroke-width=".8"/><text y="-19" text-anchor="middle" font-size="10.5" fill="#fff" font-weight="700">${G.esc(name)}</text></g>`};
    Object.values(lastBy).forEach(r=>{const [x,y]=G.xy(r.place);s.push(tag(x,y,r.ownerName||'友達',fcol[r.owner]))});
    if(seq.length){const [x,y]=G.xy(seq[seq.length-1].r.place);s.push(tag(x,y,this.D.settings.name||'わたし',I,animate?'walk':'',animate?walkEnd.toFixed(2):0))}
    s.push(`<g id="g-label" style="pointer-events:none"></g>`);
    this.svg.innerHTML=s.join('');this.apply(true);this.wireSpots();
    const em=this.root.querySelector('.empty');em.style.display=rs.length||fr.length?'none':'block';
    if(!rs.length&&!fr.length)em.innerHTML=this.win()&&this.D.records.length?'この期間の記録はまだありません。<br>左上の期間のボタンから変えられます。':'まだ記録がありません。<br>下の ＋ から、今日やったことを記録してみましょう。'}
  friendColors(){const ids=[...new Set(this.app.store.friends.map(f=>f.owner))].sort();const o={};ids.forEach((id,i)=>o[id]=G.FRIEND_COLORS[i%G.FRIEND_COLORS.length]);return o}
  apply(noRe){if(!this.vb)return;const v=this.vb;this.svg.setAttribute('viewBox',`${v.x} ${v.y} ${v.w} ${v.h}`);
    const W=v.w,set=(id,o)=>{const e=this.svg.querySelector(id);if(e)e.setAttribute('opacity',o.toFixed(2))};
    set('#g-coast',ramp(W,400,1100)*.9);set('#g-pref',ramp(W,700,1600)*(1-ramp(W,40000,90000))*.8);set('#g-world',ramp(W,5000,14000)*.9);set('#g-decor',1-ramp(W,6000,12000));
    const z=this.root.querySelector('.zt');z.textContent=W>40000?'世界':W>5000?'日本':W>1400?'県が見えるくらい':W>650?'都内全体':'街のくらい';
    if(!noRe){const k=this.k();if(Math.abs(k-this.lastK)/this.lastK>0.25)this.render()}}
  wireSpots(){const lab=this.svg.querySelector('#g-label');
    this.svg.querySelectorAll('.spot').forEach(g=>{const key=g.dataset.k,fkey=g.dataset.f;
      const arr=key?this.recs().filter(r=>G.placeKey(r.place)===key):this.friendRecs().filter(r=>r.owner+'|'+G.placeKey(r.place)===fkey);if(!arr.length)return;
      const p=arr[0].place;const [x,y]=G.xy(p);const k=this.k();
      g.onpointerenter=()=>{lab.innerHTML=`<text x="${x}" y="${y+(16+Math.min(arr.length,6)*1.3)*k}" text-anchor="middle" font-size="${12*k}" fill="#5F5E5A" stroke="${G.PAPER}" stroke-width="${3*k}" paint-order="stroke">${G.esc(p.name)}${fkey?'（'+G.esc(arr[0].ownerName||'友達')+'）':''}</text>`};
      g.onpointerleave=()=>{lab.innerHTML=''};
      g.onclick=e=>{if(this.moved)return;e.stopPropagation();this.app.showSpot(arr,!!fkey)}})}

  // ---- 操作 ----
  zoom(f,cx,cy){const v=this.vb;cx=cx??v.x+v.w/2;cy=cy??v.y+v.h/2;const nw=Math.min(700000,Math.max(80,v.w*f));const r=nw/v.w;this.vb={x:cx-(cx-v.x)*r,y:cy-(cy-v.y)*r,w:nw,h:v.h*r};this.apply()}
  toWorld(clientX,clientY){const b=this.svg.getBoundingClientRect();return [this.vb.x+(clientX-b.left)/b.width*this.vb.w,this.vb.y+(clientY-b.top)/b.height*this.vb.h]}
  bind(){const s=this.svg;
    s.addEventListener('wheel',e=>{e.preventDefault();this.stopPlay();const [x,y]=this.toWorld(e.clientX,e.clientY);this.zoom(Math.exp(e.deltaY*0.0015),x,y)},{passive:false});
    s.addEventListener('pointerdown',e=>{this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});this.moved=false;this.start={vb:{...this.vb},pts:new Map(this.pointers)};cancelAnimationFrame(this.anim)});
    s.addEventListener('pointermove',e=>{if(!this.pointers.has(e.pointerId))return;this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});const st=this.start;const b=s.getBoundingClientRect();
      if(this.pointers.size===1){const p0=st.pts.get(e.pointerId);if(!p0)return;const dx=e.clientX-p0.x,dy=e.clientY-p0.y;if(Math.hypot(dx,dy)>4){if(!this.moved)s.setPointerCapture(e.pointerId);this.moved=true}
        if(!this.moved)return;const kk=st.vb.w/b.width;this.vb={...this.vb,x:st.vb.x-dx*kk,y:st.vb.y-dy*kk};this.apply(true)}
      else if(this.pointers.size===2){this.moved=true;const ids=[...this.pointers.keys()];const a0=st.pts.get(ids[0]),b0=st.pts.get(ids[1]);if(!a0||!b0)return;const a1=this.pointers.get(ids[0]),b1=this.pointers.get(ids[1]);
        const d0=Math.hypot(a0.x-b0.x,a0.y-b0.y),d1=Math.hypot(a1.x-b1.x,a1.y-b1.y);const r=Math.min(Math.max(d0/d1,80/st.vb.w),700000/st.vb.w);
        const mx0=(a0.x+b0.x)/2-b.left,my0=(a0.y+b0.y)/2-b.top,mx1=(a1.x+b1.x)/2-b.left,my1=(a1.y+b1.y)/2-b.top;
        const wx=st.vb.x+mx0/b.width*st.vb.w,wy=st.vb.y+my0/b.height*st.vb.h;const w=st.vb.w*r,h=st.vb.h*r;
        this.vb={x:wx-mx1/b.width*w,y:wy-my1/b.height*h,w,h};this.apply(true)}});
    const up=e=>{this.pointers.delete(e.pointerId);if(this.pointers.size)this.start={vb:{...this.vb},pts:new Map(this.pointers)};else this.apply()};
    s.addEventListener('pointerup',up);s.addEventListener('pointercancel',up);
    const r=this.root;r.querySelector('.zi').onclick=()=>this.zoom(1/1.6);r.querySelector('.zo').onclick=()=>this.zoom(1.6);r.querySelector('.zf').onclick=()=>this.fitAll();
  }
  fly(t,ms,done){cancelAnimationFrame(this.anim);const f={...this.vb},t0=performance.now();
    // 遠い移動は、いったん引いてから寄る
    const far=Math.hypot((t.x+t.w/2)-(f.x+f.w/2),(t.y+t.h/2)-(f.y+f.h/2));const peak=Math.max(f.w,t.w,far*1.3);
    const step=now=>{const p=Math.min(1,(now-t0)/ms),e=ease(p);let w=f.w+(t.w-f.w)*e;if(peak>Math.max(f.w,t.w)*1.2)w=w+(peak-w)*Math.sin(Math.PI*p);const h=w*f.h/f.w;
      const cx=f.x+f.w/2+((t.x+t.w/2)-(f.x+f.w/2))*e,cy=f.y+f.h/2+((t.y+t.h/2)-(f.y+f.h/2))*e;this.vb={x:cx-w/2,y:cy-h/2,w,h};this.apply(true);
      if(p<1)this.anim=requestAnimationFrame(step);else{this.render(!!done);done&&done()}};this.anim=requestAnimationFrame(step)}
  focus(rec){if(!this.inWin(rec)){this.app.store.saveSettings({mapRange:null});this.app.toast('地図の期間を「すべての記録」に戻しました')}this.stopPlay();this.upto=null;this.hl=G.placeKey(rec.place);const [cw,ch]=this.size();this.syncSlider();
    const t=this.fitTo([rec],cw,ch,Math.max(260,cw*0.7));this.render();this.fly(t,900);this.caption([rec]);
    clearTimeout(this.hlT);this.hlT=setTimeout(()=>{this.hl=null},4000)}
  caption(rs){const c=this.root.querySelector('.cap');if(!rs||!rs.length){c.style.display='none';return}c.style.display='block';
    c.innerHTML=rs.map(r=>`<div class="capl">${r.mark?G.markIcon(r.mark,18):''}<span class="mut">${G.md(r.date)}</span><b>${G.esc(r.place.name)}</b><span class="${r.kind==='mem'?'kmem':'kdo'}">${r.kind==='mem'?'思い出':'やったこと'}</span><span>${G.esc(r.memo)}</span></div>`).join('')}

  // ---- 再生 ----
  range(){const w=this.win();const ds=this.D.records.filter(r=>this.inWin(r)).map(r=>r.date).sort();
    if(w){const e=[w.to,G.today()].sort()[0];return [w.from,[w.from,e,ds[ds.length-1]].filter(Boolean).sort().pop()]}
    const st=this.D.settings;const first=[st.start,ds[0]].filter(Boolean).sort()[0];
    const end=[st.end,G.today()].sort()[0];const last=[end,ds[ds.length-1]].filter(Boolean).sort().pop();return [first,last]}
  syncSlider(){const sl=this.root.querySelector('.sl');const [a,b]=this.range();const n=Math.max(0,G.dayIndex(b,a));sl.max=n;sl.value=this.upto?G.dayIndex(this.upto,a):n;
    this.root.querySelector('.day').textContent=this.upto?G.dayLabel(this.upto,this.D.settings):'ぜんぶ';
    const w=this.win();this.root.querySelector('.mr span').textContent=w?(w.name||G.md(w.from)+'〜'+G.md(w.to)):'すべての記録'}
  setDay(i){const [a]=this.range();const sl=this.root.querySelector('.sl');this.upto=+i>=+sl.max?null:G.addDays(a,+i);this.syncSlider();this.render(true);
    this.caption(this.upto?this.D.records.filter(r=>r.date===this.upto&&r.place):null)}
  stopPlay(){if(!this.timer)return;clearTimeout(this.timer);this.timer=null;this.playBtn(false)}
  playBtn(on){const b=this.root.querySelector('.play');b.innerHTML=`<i class="ti ti-player-${on?'pause':'play'}" aria-hidden="true"></i>`;b.setAttribute('aria-label',on?'一時停止':'再生')}
  togglePlay(){if(this.timer){this.stopPlay();return}const [a,b]=this.range();if(!this.D.records.length){this.app.toast('まだ記録がありません');return}
    if(!this.upto||this.upto>=b)this.upto=a;this.playBtn(true);const step=()=>{this.syncSlider();const rs=this.recs();const today=this.D.records.filter(r=>r.date===this.upto&&r.place);
      const [cw,ch]=this.size();const target=this.fitTo((rs.slice(-3).length?rs.slice(-3):rs),cw,ch,Math.max(300,cw*0.8));
      if(today.length){this.fly(target,900,()=>{});this.caption(today)}else this.render();
      const sd=0.42-((this.D.settings.speed||3)-1)*0.04;
      this.timer=setTimeout(()=>{if(this.upto>=b){this.stopPlay();this.upto=null;this.syncSlider();this.caption(null);setTimeout(()=>this.fly(this.fitTo([...this.recs(),...this.friendRecs()]),1400),500);return}
        this.upto=G.addDays(this.upto,1);step()},today.length?900+700+sd*9000:120)};step()}
}
window.MapView=MapView;
})();
