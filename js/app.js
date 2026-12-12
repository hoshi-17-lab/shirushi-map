// 画面：ヘッダー・タブ・記録シート・カレンダー・目標・設定
(function(){
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=G.esc;
const KIND={do:'やったこと',mem:'思い出'};
const VIS={place:'場所だけ',memo:'メモも',hidden:'見せない'};

const App={tab:'map'};
window.App=App;

// LINE・Instagram などアプリの中のブラウザでは、Googleログインの画面が別の場所に開いて失敗しやすい
App.inApp=/ Line\/|FBAN|FBAV|Instagram|MicroMessenger|KAKAOTALK/i.test(navigator.userAgent);
// LINE は URL に openExternalBrowser=1 をつけると Safari / Chrome で開き直してくれる
if(/ Line\//i.test(navigator.userAgent)&&!/openExternalBrowser=1/.test(location.search)){location.replace(location.href+(location.search?'&':'?')+'openExternalBrowser=1')}
// 新しい版が公開されていたら読み直す（スマホが古い版を覚えていても届くように）
App.checkUpdate=()=>fetch('version.json?'+Date.now(),{cache:'no-store'}).then(r=>r.json()).then(j=>{
  if(!j.v||j.v===window.APP_VER||sessionStorage.getItem('reloadedFor')===j.v)return;sessionStorage.setItem('reloadedFor',j.v);
  const q=new URLSearchParams(location.search);q.set('v',j.v);location.replace(location.pathname+'?'+q)}).catch(()=>{});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')App.checkUpdate()});
App.start=async function(){App.checkUpdate();
  App.store=Store.create();
  try{await App.store.init()}catch(e){console.error(e);App.toast('Firebaseにつながりませんでした。この端末に保存します');App.store=new Store.LocalStore()}
  App.map=new MapView($('#v-map'),App);
  App.store.onChange(()=>App.refresh());
  $$('nav [data-tab]').forEach(b=>b.onclick=()=>App.go(b.dataset.tab));
  $('#plus').onclick=()=>App.recordSheet();
  $('#menuBtn').onclick=()=>App.settingsSheet();
  const m=$('#v-map');m.querySelector('.play').onclick=()=>App.map.togglePlay();
  m.querySelector('.sl').oninput=e=>{App.map.stopPlay();App.map.setDay(e.target.value)};
  m.querySelector('.vid').onclick=()=>Video.sheet(App);
  m.querySelector('.mr').onclick=()=>App.mapRangeSheet();
  m.querySelector('.fr').onclick=()=>{App.map.showFriends=!App.map.showFriends;m.querySelector('.fr').classList.toggle('on',App.map.showFriends);App.map.render()};
  $('#sheet').onclick=e=>{if(e.target.id==='sheet')App.close()};
  document.addEventListener('keydown',e=>{if(e.key==='Escape')App.close()});
  G.load().then(()=>{App.map.coastD=App.map.innerD=App.map.worldD=null;App.map.render()});
  const join=new URLSearchParams(location.search).get('join');if(join)App.pendingJoin=join;
  App.refresh();
};

App.refresh=function(){const st=App.store;
  const gate=$('#gate');const needLogin=st.mode==='firebase'&&!st.user;gate.style.display=needLogin?'flex':'none';
  if(needLogin){$('#gateNote').style.display=App.inApp?'block':'none';
    $('#gateCopy').onclick=()=>{navigator.clipboard.writeText(location.origin+location.pathname).then(()=>App.toast('アドレスをコピーしました。Safariに貼り付けて開いてください'))};
    $('#gateBtn').onclick=()=>st.signIn().catch(e=>{if(e.code==='auth/popup-closed-by-user'||e.code==='auth/cancelled-popup-request')return;
      $('#gateNote').style.display='block';App.toast('ログインできませんでした（'+e.code+'）')});return}
  if(App.pendingJoin&&st.mode==='firebase'&&st.user){const g=App.pendingJoin;App.pendingJoin=null;history.replaceState(null,'',location.pathname);
    if(!st.groups.includes(g)&&confirm('友達の地図に参加しますか？\n参加すると、「見せない」以外の記録の場所が友達に見えるようになります。'))st.joinGroup(g).then(()=>App.toast('参加しました')).catch(()=>App.toast('参加できませんでした。招待リンクを確かめてください'))}
  App.header();App.map.syncSlider();App.map.render();
  $('#v-map .fr').style.display=st.friends.length?'':'none';
  if(App.tab==='cal')App.calendar();if(App.tab==='goal')App.goals();if(App.tab==='rev')Review.page(App);
};
App.header=function(){const s=App.store.D.settings;const t=G.today();const n=G.dayIndex(s.end,s.start)+1;const i=G.dayIndex(t,s.start);
  const pn=s.periodName||'';$('#sub').textContent=i<0?`${pn}まで あと${-i}日`:i>=n?`${pn} おわり`:`${pn}　${i+1}日目 / ${n}`;
  $('#ttl').textContent={map:'地図',cal:'カレンダー',goal:'目標',rev:'ふり返り'}[App.tab]};
App.go=function(tab){App.tab=tab;$$('.view').forEach(v=>v.classList.toggle('on',v.id==='v-'+tab));$$('nav [data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));
  if(tab!=='map')App.map.stopPlay();if(tab!=='rev')Review.stop&&Review.stop();App.refresh()};
App.toast=function(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(App.tt);App.tt=setTimeout(()=>e.classList.remove('on'),2600)};
App.open=function(html,onMount){const s=$('#sheet');$('#sheet .in').innerHTML=`<button class="x" aria-label="閉じる"><i class="ti ti-x" aria-hidden="true"></i></button>`+html;s.classList.add('open');$('#sheet .x').onclick=App.close;onMount&&onMount($('#sheet .in'))};
App.close=function(){$('#sheet').classList.remove('open');App.onClose&&App.onClose();App.onClose=null};
App.goal=id=>App.store.D.goals.find(g=>g.id===id);
App.recColor=r=>r.kind==='mem'?(r.color||(r.mark?G.MK[r.mark][1]:'#D4537E')):((App.goal((r.goals||[])[0])||{}).color||G.PLAIN);
App.colorBtns=(cur,attr)=>G.GOAL_COLORS.map(c=>`<button ${attr}="${c}" class="${c===cur?'on':''}" style="background:${c}" title="${G.COLOR_NAMES[c]}" aria-label="${G.COLOR_NAMES[c]}"></button>`).join('');

// ---- 記録シート ----
App.recordSheet=function(rec,preset){const st=App.store,D=st.D;const isNew=!rec;
  const r=rec?JSON.parse(JSON.stringify(rec)):{id:st.newId(),date:(preset&&preset.date)||G.today(),kind:'do',goals:[],memo:'',place:preset&&preset.place?{...preset.place}:null,mark:'',vis:'place',at:Date.now()};
  const recent=[];[...D.records].sort((a,b)=>(b.at||0)-(a.at||0)).forEach(x=>{if(x.place&&!recent.some(p=>p.name===x.place.name)&&recent.length<6)recent.push(x.place)});
  App.open(`<h3>${isNew?'記録する':'記録をなおす'}</h3>
  <div class="row2"><label class="lbl">日付<input type="date" id="f-date" value="${r.date}"></label>
  <div><div class="lbl">種類</div><div class="seg" id="f-kind">${Object.entries(KIND).map(([k,v])=>`<button data-v="${k}">${v}</button>`).join('')}</div></div></div>
  <div class="lbl">場所</div>
  <div class="placebox"><input id="f-pname" placeholder="場所の名前" value="${esc(r.place?r.place.name:'')}"><button id="f-gps" class="sm"><i class="ti ti-current-location" aria-hidden="true"></i>いまの場所</button></div>
  <div class="hint" id="f-pinfo"></div>
  <div class="chips" id="f-places">${[...D.favs.map(f=>({...f,fav:1})),...recent.filter(p=>!D.favs.some(f=>f.name===p.name))].map((p,i)=>`<button class="chip" data-i="${i}">${p.fav?'<i class="ti ti-star" aria-hidden="true"></i>':''}${esc(p.name)}</button>`).join('')}<button class="chip" id="f-more"><i class="ti ti-search" aria-hidden="true"></i>ほかを探す</button></div>
  <div id="f-search" style="display:none"><div class="placebox"><input id="f-q" placeholder="駅名・地名・お店など（海外もOK）"><button class="sm" id="f-osm">検索</button></div><div class="hint">一覧にない場所は OpenStreetMap で検索します（入力したことばが送られます）</div><div class="chips" id="f-res"></div></div>
  <label class="check"><input type="checkbox" id="f-fav">この場所をお気に入りに登録</label>
  <div class="lbl">目標</div><div class="chips" id="f-goals">${D.goals.length?D.goals.map(g=>`<button class="chip goal" data-id="${g.id}" style="--c:${g.color}"><i class="dot" style="background:${g.color}"></i>${esc(g.name)}</button>`).join(''):'<span class="hint">目標ページで目標を作ると、ここで選べます</span>'}</div>
  <div class="lbl">メモ</div><div class="memo"><textarea id="f-memo" rows="3" placeholder="やったこと・思ったことを自由に">${esc(r.memo)}</textarea>${(window.SpeechRecognition||window.webkitSpeechRecognition)?'<button class="mic" id="f-mic" aria-label="声で入力"><i class="ti ti-microphone" aria-hidden="true"></i></button>':''}</div>
  <div class="lbl">マーク</div><div class="marks" id="f-mark"><button data-v="" class="none">なし</button>${Object.entries(G.MK).map(([k,v])=>`<button data-v="${k}" title="${v[0]}">${G.markIcon(k,26)}<span>${v[0]}</span></button>`).join('')}</div>
  <div id="f-colrow"><div class="lbl">水彩の色（思い出）</div><div class="colors" id="f-color"><button data-col="" class="auto${r.color?'':' on'}" aria-label="マークの色">マークの色</button>${App.colorBtns(r.color,'data-col')}</div></div>
  <div class="lbl">友達への見せ方</div><div class="seg" id="f-vis">${Object.entries(VIS).map(([k,v])=>`<button data-v="${k}">${v}</button>`).join('')}</div>
  <div class="actions">${isNew?'':'<button id="f-del" class="danger">削除</button>'}<button id="f-save" class="main">保存</button></div>`,root=>{
    const places=[...D.favs.map(f=>({...f,fav:1})),...recent.filter(p=>!D.favs.some(f=>f.name===p.name))];
    const seg=(id,key)=>{const el=$('#'+id,root);const upd=()=>$$('button',el).forEach(b=>b.classList.toggle('on',b.dataset.v===String(r[key])));$$('button',el).forEach(b=>b.onclick=()=>{r[key]=b.dataset.v;upd()});upd()};
    seg('f-kind','kind');seg('f-vis','vis');seg('f-mark','mark');
    const colRow=$('#f-colrow',root);const showCol=()=>{colRow.style.display=r.kind==='mem'?'':'none'};showCol();$$('#f-kind button',root).forEach(b=>b.addEventListener('click',showCol));
    $$('#f-color button',root).forEach(b=>b.onclick=()=>{r.color=b.dataset.col||'';$$('#f-color button',root).forEach(x=>x.classList.toggle('on',x===b))});
    const info=$('#f-pinfo',root);const setPlace=(p,msg)=>{r.place={name:p.name,lat:+p.lat,lng:+p.lng};$('#f-pname',root).value=p.name;info.textContent=msg||'';$('#f-fav',root).checked=false};
    if(r.place)info.textContent='';
    $$('#f-places [data-i]',root).forEach(b=>b.onclick=()=>setPlace(places[+b.dataset.i]));
    $('#f-more',root).onclick=()=>{const s=$('#f-search',root);s.style.display=s.style.display==='none'?'block':'none';$('#f-q',root).focus()};
    const showRes=list=>{$('#f-res',root).innerHTML=list.map((p,i)=>`<button class="chip" data-r="${i}">${esc(p.name)}</button>`).join('')||'<span class="hint">見つかりませんでした</span>';$$('#f-res [data-r]',root).forEach(b=>b.onclick=()=>{setPlace(list[+b.dataset.r]);$('#f-search',root).style.display='none'})};
    $('#f-q',root).oninput=e=>{const q=e.target.value.trim();showRes(q?G.LANDMARKS.filter(p=>p.name.includes(q)).slice(0,8):[])};
    $('#f-osm',root).onclick=async()=>{const q=$('#f-q',root).value.trim();if(!q)return;$('#f-res',root).innerHTML='<span class="hint">検索中…</span>';
      try{const j=await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=6&accept-language=ja&q='+encodeURIComponent(q)).then(r=>r.json());
        showRes(j.map(x=>({name:(x.name||x.display_name.split(',')[0]).slice(0,30),lat:+x.lat,lng:+x.lon})))}catch(e){$('#f-res',root).innerHTML='<span class="hint">検索できませんでした</span>'}};
    $('#f-gps',root).onclick=()=>{if(!navigator.geolocation){info.textContent='この端末では位置情報が使えません。一覧から選んでください';return}info.textContent='位置情報を取得中…';
      navigator.geolocation.getCurrentPosition(pos=>{const here={lat:pos.coords.latitude,lng:pos.coords.longitude};
        const f=G.nearest(here,D.favs),l=G.nearest(here,G.LANDMARKS);
        if(f&&f.d<400)setPlace(f.item,`お気に入りの「${f.item.name}」の近くです（${Math.round(f.d)}m）`);
        else if(l&&l.d<1500)setPlace({name:l.item.name,...here},`${l.item.name}の近く（${Math.round(l.d)}m）。名前は直せます`);
        else{setPlace({name:'',...here},'近くに登録された地名がありません。名前を入れてください');$('#f-pname',root).focus()}},
        err=>{info.textContent=err.code===1?'位置情報が許可されていません。一覧から選ぶか、ほかを探すを使ってください':'位置情報を取得できませんでした'},{enableHighAccuracy:true,timeout:12000,maximumAge:60000})};
    const gl=$('#f-goals',root);const updG=()=>$$('.goal',gl).forEach(b=>b.classList.toggle('on',r.goals.includes(b.dataset.id)));$$('.goal',gl).forEach(b=>b.onclick=()=>{r.goals=r.goals.includes(b.dataset.id)?r.goals.filter(x=>x!==b.dataset.id):[...r.goals,b.dataset.id];updG()});updG();
    const mic=$('#f-mic',root);if(mic){let rec=null;mic.onclick=()=>{if(rec){rec.stop();return}const SR=window.SpeechRecognition||window.webkitSpeechRecognition;rec=new SR();rec.lang='ja-JP';rec.interimResults=true;rec.continuous=true;
      const ta=$('#f-memo',root);const base=ta.value;rec.onresult=e=>{let t='';for(const x of e.results)t+=x[0].transcript;ta.value=base+(base&&!base.endsWith('\n')?' ':'')+t};
      rec.onend=()=>{rec=null;mic.classList.remove('on')};rec.onerror=()=>App.toast('声の入力が使えませんでした');mic.classList.add('on');rec.start()}}
    if(!isNew)$('#f-del',root).onclick=async()=>{if(!confirm('この記録を削除しますか？元に戻せません'))return;await st.deleteRecord(r.id);App.close();App.toast('削除しました')};
    $('#f-save',root).onclick=async()=>{r.date=$('#f-date',root).value||G.today();r.memo=$('#f-memo',root).value.trim();const nm=$('#f-pname',root).value.trim();
      if(!r.place||r.place.lat==null){info.textContent='場所を選んでください（いまの場所・一覧・ほかを探す）';info.classList.add('err');return}
      if(!nm){info.textContent='場所の名前を入れてください';info.classList.add('err');return}
      r.place.name=nm;if(!r.memo&&!r.mark){$('#f-memo',root).placeholder='ひとことでも書いておくと、あとで思い出せます';}
      if($('#f-fav',root).checked&&!D.favs.some(f=>f.name===nm))await st.saveFav({id:st.newId(),...r.place});
      if(r.kind==='mem')r.goals=r.goals||[];await st.saveRecord(r);App.close();App.toast(isNew?'記録しました':'なおしました');
      if(isNew){App.go('map');App.map.focus(r)}};
  })};

// ---- 場所の記録一覧（地図で場所を押したとき）----
App.recLine=(r,opt={})=>`<div class="rline" data-id="${r.id||''}">${r.mark?G.markIcon(r.mark,22):'<span style="width:22px"></span>'}<div class="rbody"><div class="rhead"><span class="mut">${G.md(r.date)}</span>${opt.place?`<b>${esc(r.place.name)}</b>`:''}<span class="${r.kind==='mem'?'kmem':'kdo'}">${KIND[r.kind]}</span>${(r.goals||[]).map(id=>{const g=App.goal(id);return g?`<span class="gtag" style="--c:${g.color}">${esc(g.name)}</span>`:''}).join('')}</div><div class="rmemo">${r.memo!=null?esc(r.memo)||'<span class="mut">（メモなし）</span>':'<span class="mut">（場所だけ）</span>'}</div></div>${opt.actions||''}</div>`;
App.showSpot=function(arr,friend){const p=arr[0].place;const s=[...arr].sort((a,b)=>a.date<b.date?-1:1);
  App.open(`<h3>${esc(p.name)}</h3><div class="hint">${friend?esc(arr[0].ownerName||'友達')+'の記録 · ':''}${arr.length}件</div>${s.map(r=>App.recLine(r,{actions:friend?'':`<button class="sm ghost ed" aria-label="なおす"><i class="ti ti-pencil" aria-hidden="true"></i></button>`})).join('')}${friend?'':`<div class="actions"><button class="main" id="s-add">ここで記録する</button></div>`}`,root=>{
    $$('.ed',root).forEach(b=>b.onclick=()=>{const id=b.closest('.rline').dataset.id;App.recordSheet(App.store.D.records.find(x=>x.id===id))});
    const a=$('#s-add',root);if(a)a.onclick=()=>App.recordSheet(null,{place:{name:p.name,lat:p.lat,lng:p.lng}})})};

// ---- カレンダー ----
App.calendar=function(){const D=App.store.D,s=D.settings;const n=G.dayIndex(s.end,s.start)+1;const t=G.today();const by={};D.records.forEach(r=>(by[r.date]=by[r.date]||[]).push(r));
  const first=G.parse(s.start);const pad=(first.getDay()+6)%7;let h=`<div class="legend">${D.goals.map(g=>`<span><i class="dot" style="background:${g.color}"></i>${esc(g.name)}</span>`).join('')}<span><i class="dot" style="background:#EF9F27"></i>思い出</span></div>
  <div class="cal"><div class="wk">月</div><div class="wk">火</div><div class="wk">水</div><div class="wk">木</div><div class="wk">金</div><div class="wk">土</div><div class="wk">日</div>`;
  for(let i=0;i<pad;i++)h+='<div></div>';
  for(let i=0;i<n;i++){const d=G.addDays(s.start,i);const rs=by[d]||[];const dt=G.parse(d);const cols=[...new Set(rs.flatMap(r=>r.kind==='mem'?['#EF9F27']:(r.goals||[]).map(id=>(App.goal(id)||{}).color).filter(Boolean)))];
    const tint=rs.length?`background:color-mix(in srgb, ${cols[0]||G.PLAIN} ${Math.min(10+rs.length*7,34)}%, #fff)`:'';
    h+=`<button class="cell${d>t?' f':''}${d===t?' t':''}" data-d="${d}" style="${tint}"><span>${dt.getDate()===1||i===0?(dt.getMonth()+1)+'/':''}${dt.getDate()}</span><span class="dots">${cols.slice(0,4).map(c=>`<i style="background:${c}"></i>`).join('')}</span></button>`}
  h+='</div>';const done=Object.keys(by).filter(d=>d>=s.start&&d<=s.end).length;
  h+=`<div class="hint" style="margin-top:10px">記録のある日：${done}日 / ${n}日</div>`;
  $('#v-cal').innerHTML=h;$$('#v-cal .cell').forEach(c=>c.onclick=()=>App.daySheet(c.dataset.d))};
App.daySheet=function(d){const rs=App.store.D.records.filter(r=>r.date===d).sort((a,b)=>(a.at||0)-(b.at||0));
  App.open(`<h3>${G.dayLabel(d,App.store.D.settings)}</h3>${rs.length?rs.map(r=>App.recLine(r,{place:1,actions:`<button class="sm ghost go" aria-label="地図で見る"><i class="ti ti-map-pin" aria-hidden="true"></i></button><button class="sm ghost ed" aria-label="なおす"><i class="ti ti-pencil" aria-hidden="true"></i></button>`})).join(''):'<div class="hint">この日の記録はありません</div>'}<div class="actions"><button class="main" id="d-add">この日に記録する</button></div>`,root=>{
    $$('.go',root).forEach(b=>b.onclick=()=>{const r=rs.find(x=>x.id===b.closest('.rline').dataset.id);App.close();App.go('map');App.map.focus(r)});
    $$('.ed',root).forEach(b=>b.onclick=()=>App.recordSheet(rs.find(x=>x.id===b.closest('.rline').dataset.id)));
    $('#d-add',root).onclick=()=>App.recordSheet(null,{date:d})})};

// ---- 目標 ----
App.mapRangeSheet=function(){const st=App.store,s=st.D.settings,w=s.mapRange;const t=G.today();
  const isP=p=>w&&w.from===p.start&&w.to===p.end;const custom=w&&!s.periods.some(isP);
  App.open(`<h3>地図に出す期間</h3><div class="hint">地図と再生に出す記録の期間を選びます。ほかの記録は隠れるだけで、消えません。</div>
  <div class="mopt"><button data-m="all" class="${w?'':'on'}">すべての記録</button>
  ${s.periods.map(p=>`<button data-m="${p.id}" class="${isP(p)?'on':''}"><span>${G.esc(p.name)}</span><span class="mut">${G.md(p.start)}〜${G.md(p.end)}</span></button>`).join('')}</div>
  <div class="lbl">日付を自由に選ぶ</div><div class="row2"><label class="lbl">から<input type="date" id="mr-a" value="${custom?w.from:G.addDays(t,-6)}"></label><label class="lbl">まで<input type="date" id="mr-b" value="${custom?w.to:t}"></label></div>
  <div class="actions"><button class="main" id="mr-go">この日付で見る</button></div>`,root=>{
    const set=async v=>{App.map.stopPlay();App.map.upto=null;await st.saveSettings({mapRange:v});App.close();App.map.syncSlider();App.map.fitAll()};
    root.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{if(b.dataset.m==='all')return set(null);const p=s.periods.find(x=>x.id===b.dataset.m);set({from:p.start,to:p.end,name:p.name})});
    root.querySelector('#mr-go').onclick=()=>{const a=root.querySelector('#mr-a').value,b=root.querySelector('#mr-b').value;if(!a||!b||b<a){App.toast('日付を確かめてください');return}set({from:a,to:b})}})};
App.openGoal=null;
App.goals=function(){const D=App.store.D;const el=$('#v-goal');
  let h=D.goals.map(g=>{const rs=D.records.filter(r=>(r.goals||[]).includes(g.id)).sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.at||0)-(b.at||0));const open=App.openGoal===g.id;
    return `<div class="gcard${open?' open':''}" data-id="${g.id}"><button class="ghead"><i class="dot big" style="background:${g.color}"></i><b>${esc(g.name)}</b><span class="mut">${rs.length}件${rs.length?' · 最後 '+G.md(rs[rs.length-1].date):''}</span><i class="ti ti-chevron-${open?'up':'down'}" aria-hidden="true"></i></button>
    ${open?`<div class="glist">${rs.length?rs.map(r=>`<button class="gitem" data-r="${r.id}"><span class="mut">${G.md(r.date)}</span><span class="gmemo">${esc(r.memo)||'<span class="mut">（メモなし）</span>'}</span><span class="gpl"><i class="ti ti-map-pin" aria-hidden="true"></i>${esc(r.place?r.place.name:'')}</span></button>`).join(''):'<div class="hint">まだ記録がありません</div>'}<div class="gact"><button class="sm ghost" data-edit="${g.id}"><i class="ti ti-pencil" aria-hidden="true"></i>名前と色</button></div></div>`:''}</div>`}).join('');
  h+=`<button class="addgoal" id="g-add"><i class="ti ti-plus" aria-hidden="true"></i>目標を追加</button>`;
  if(!D.goals.length)h=`<div class="hint" style="margin:6px 2px 14px">やりたいことを目標にしておくと、記録に色がつき、目標ごとに記録を日付順で見返せます。</div>`+h;
  el.innerHTML=h;
  $$('.ghead',el).forEach(b=>b.onclick=()=>{const id=b.parentElement.dataset.id;App.openGoal=App.openGoal===id?null:id;App.goals()});
  $$('.gitem',el).forEach(b=>b.onclick=()=>{const r=D.records.find(x=>x.id===b.dataset.r);App.go('map');App.map.focus(r)});
  $$('[data-edit]',el).forEach(b=>b.onclick=()=>App.goalSheet(App.goal(b.dataset.edit)));
  $('#g-add',el).onclick=()=>App.goalSheet(null)};
App.goalSheet=function(g){const st=App.store;const isNew=!g;g=g?{...g}:{id:st.newId(),name:'',color:G.GOAL_COLORS[st.D.goals.length%G.GOAL_COLORS.length]};
  App.open(`<h3>${isNew?'目標を追加':'目標をなおす'}</h3><input id="g-name" placeholder="例：TOEIC 800点 / 統計の勉強 / 体を動かす" value="${esc(g.name)}"><div class="err" id="g-err"></div><div class="lbl">色</div><div class="colors">${App.colorBtns(null,'data-c')}</div>
  <div class="actions">${isNew?'':'<button class="danger" id="g-del">削除</button>'}<button class="main" id="g-save">保存</button></div>`,root=>{
    const upd=()=>$$('.colors button',root).forEach(b=>b.classList.toggle('on',b.dataset.c===g.color));$$('.colors button',root).forEach(b=>b.onclick=()=>{g.color=b.dataset.c;upd()});upd();
    $('#g-name',root).oninput=()=>$('#g-err',root).textContent='';
    $('#g-save',root).onclick=async()=>{g.name=$('#g-name',root).value.trim();if(!g.name){$('#g-err',root).textContent='名前を入れてください';return}await st.saveGoal(g);App.close()};
    if(!isNew)$('#g-del',root).onclick=async()=>{if(!confirm(`「${g.name}」を削除しますか？記録は消えず、この目標のタグだけ外れます`))return;await st.deleteGoal(g.id);App.close()}})};

// ---- 設定 ----
App.settingsSheet=function(){const st=App.store,D=st.D,s=D.settings;const fb=st.mode==='firebase';
  const base=location.origin+location.pathname;
  App.open(`<h3>設定</h3>
  <div class="lbl">地図での名前</div><input id="s-name" value="${esc(s.name)}">
  <div class="lbl">期間</div><div class="placebox"><select id="s-per">${s.periods.map(p=>`<option value="${p.id}"${p.id===s.cur?' selected':''}>${esc(p.name)}</option>`).join('')}</select><button class="sm" id="s-padd"><i class="ti ti-plus" aria-hidden="true"></i>期間を追加</button></div>
  <div class="hint">カレンダー・ふり返り・動画は、選んだ期間の記録で表示します。地図にはすべての記録が出ます。</div>
  <label class="lbl">期間の名前<input id="s-pname" value="${esc(s.periodName)}" placeholder="例：2027 春休み"></label>
  <div class="row2"><label class="lbl">はじまり<input type="date" id="s-start" value="${s.start}"></label><label class="lbl">おわり<input type="date" id="s-end" value="${s.end}"></label></div>
  ${s.periods.length>1?'<button class="sm ghost danger" id="s-pdel" style="margin-top:8px">この期間を一覧から外す</button>':''}
  <div class="lbl">歩く速さ</div><div class="speed"><span class="mut">ゆっくり</span><input type="range" id="s-speed" min="1" max="10" step="1" value="${s.speed||3}"><span class="mut">はやい</span></div>
  <div class="lbl">お気に入りの場所</div><div class="chips">${D.favs.length?D.favs.map(f=>`<span class="chip">${esc(f.name)}<button class="xs" data-fav="${f.id}" aria-label="${esc(f.name)}を外す"><i class="ti ti-x" aria-hidden="true"></i></button></span>`).join(''):'<span class="hint">記録するときに「お気に入りに登録」で増やせます</span>'}</div>
  <div class="lbl">友達</div>${fb?(st.groups.length?`<div class="hint">友達の地図に参加中。下のリンクを送ると、相手も参加できます。</div><div class="placebox"><input readonly id="s-link" value="${base}?join=${st.groups[0]}"><button class="sm" id="s-copy">コピー</button></div>`:`<div class="hint">友達の地図を作って、招待リンクを送ります。「見せない」以外の記録の場所が見えるようになります（メモは「メモも」にした記録だけ）。</div><button id="s-group">友達の地図を作る</button>`):`<div class="hint">友達と重ねるには、Firebaseをつないでログインしてください（いまはこの端末だけに保存しています）。</div>`}
  <div class="lbl">アカウント</div>${fb?`<div class="hint">${esc(st.user.email||st.user.displayName||'')} でログイン中</div><button id="s-out">ログアウト</button>`:'<div class="hint">この端末のブラウザに保存しています。ブラウザのデータを消すと記録も消えるので、ときどき書き出してください。</div>'}
  <div class="lbl">データ</div><div class="btns"><button id="s-exp"><i class="ti ti-download" aria-hidden="true"></i>書き出す</button><label class="btn"><i class="ti ti-upload" aria-hidden="true"></i>読み込む<input type="file" id="s-imp" accept="application/json" hidden></label><button id="s-demo">見本の記録を入れる</button></div>
  <div class="actions"><button class="main" id="s-save">保存</button></div>`,root=>{
    $('#s-per',root).onchange=async e=>{await st.saveSettings({cur:e.target.value});App.settingsSheet()};
    $('#s-padd',root).onclick=async()=>{const id=st.newId();const t=G.today();await st.saveSettings({periods:[...s.periods,{id,name:'新しい期間',start:t,end:G.addDays(t,29)}],cur:id});App.settingsSheet();setTimeout(()=>{const n=$('#s-pname');n.focus();n.select()},50)};
    const pd=$('#s-pdel',root);if(pd)pd.onclick=async()=>{if(!confirm(`「${s.periodName}」を期間の一覧から外しますか？記録は消えません`))return;const rest=s.periods.filter(p=>p.id!==s.cur);await st.saveSettings({periods:rest,cur:rest[0].id});App.settingsSheet()};
    $$('[data-fav]',root).forEach(b=>b.onclick=async()=>{await st.deleteFav(b.dataset.fav);App.settingsSheet()});
    const c=$('#s-copy',root);if(c)c.onclick=()=>{navigator.clipboard.writeText($('#s-link',root).value);App.toast('コピーしました')};
    const g=$('#s-group',root);if(g)g.onclick=async()=>{await st.createGroup();App.settingsSheet()};
    const o=$('#s-out',root);if(o)o.onclick=async()=>{await st.signOut();App.close()};
    $('#s-exp',root).onclick=()=>{const b=new Blob([JSON.stringify(D,null,1)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=`haruyasumi-${G.today()}.json`;a.click()};
    $('#s-imp',root).onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());if(!Array.isArray(d.records))throw 0;
      if(!confirm(`${d.records.length}件の記録を読み込みます。${fb?'今の記録に追加されます':'今の記録は置きかわります'}。よいですか？`))return;await st.replaceAll(d);App.close();App.toast('読み込みました')}catch(_){App.toast('読み込めないファイルです')}};
    $('#s-demo',root).onclick=async()=>{if(D.records.length&&!confirm('見本の記録を今の記録に追加します。よいですか？'))return;await Demo.load(st);App.close();App.go('map');App.map.fitAll();App.toast('見本の記録を入れました')};
    $('#s-save',root).onclick=async()=>{const a=$('#s-start',root).value,b=$('#s-end',root).value;if(!a||!b||b<a){App.toast('期間を確かめてください');return}
      const pname=$('#s-pname',root).value.trim()||'名前のない期間';const periods=s.periods.map(p=>p.id===s.cur?{...p,name:pname,start:a,end:b}:p);
      await st.saveSettings({name:$('#s-name',root).value.trim()||'わたし',periods,speed:+$('#s-speed',root).value});App.close();App.toast('保存しました')}})};

// ---- 見本の記録 ----
window.Demo={async load(st){const D=st.D;const gid=()=>st.newId();
  const goals=[{id:gid(),name:'英語・TOEIC',color:'#378ADD'},{id:gid(),name:'統計の勉強',color:'#7F77DD'},{id:gid(),name:'体を動かす',color:'#D85A30'}];
  for(const g of goals)if(!D.goals.some(x=>x.name===g.name))await st.saveGoal(g);
  const gm=Object.fromEntries(st.D.goals.map(g=>[g.name,g.id]));const L=n=>G.LANDMARKS.find(p=>p.name===n);
  const E=[[0,'渋谷','do','英語・TOEIC','単語アプリ30分','book'],[2,'本郷','do','統計の勉強','回帰分析の章を読み終えた','book'],[5,'谷中','mem','','猫が3匹いた','heart'],[7,'新宿','do','英語・TOEIC','模試1セット',''],[9,'神保町','mem','','古本屋で昔の地図','star'],[12,'御茶ノ水','do','英語・TOEIC','シャドーイング',''],[14,'上野','mem','','梅が咲きはじめてた','flower'],[17,'新宿','do','統計の勉強','Rで練習問題',''],[19,'清澄白河','mem','','ここのラテ、また来たい','cup'],[23,'立川','mem','','昭和記念公園を一周','mt'],[26,'渋谷','do','英語・TOEIC','語彙まとめ',''],[29,'川越','mem','','小江戸を食べ歩き','food'],[33,'吉祥寺','mem','','ボートに乗った','cam'],[36,'東京駅','do','英語・TOEIC','移動中にリスニング',''],[39,'本郷','do','統計の勉強','分散分析が腑に落ちた','star'],[43,'鎌倉','mem','','鎌倉で海を見た','mt'],[47,'中目黒','do','英語・TOEIC','模試2回目 +40点','star'],[52,'高尾山','mem','','高尾山に登った','mt'],[57,'中華街','mem','','中華街で肉まん','food'],[62,'二子玉川','do','体を動かす','多摩川沿いを走った',''],[66,'新宿','do','英語・TOEIC','Part3を復習','book']];
  let at=Date.now();for(const e of E){const p=L(e[1]);await st.saveRecord({id:st.newId(),date:G.addDays(D.settings.start,e[0]),kind:e[2],goals:e[3]?[gm[e[3]]]:[],memo:e[4],place:{name:p.name,lat:p.lat,lng:p.lng},mark:e[5],vis:'place',at:at++})}
  const ny={name:'ニューヨーク',lat:40.7580,lng:-73.9855};await st.saveRecord({id:st.newId(),date:G.addDays(D.settings.start,68),kind:'mem',goals:[],memo:'（海外の記録の見本）タイムズスクエア',place:ny,mark:'cam',vis:'place',at:at++})}};

document.addEventListener('DOMContentLoaded',()=>App.start());
})();
