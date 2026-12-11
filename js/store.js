// データの保存。Firebase の設定がなければこの端末（localStorage）に保存する。
// どちらの保存先も同じ形のデータ（D）と同じメソッドを持つ。
(function(){
const KEY='haruyasumi.v1';
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const DEFAULT={
  records:[],   // {id,date:'2027-02-03',kind:'do'|'mem',goals:[id],memo,place:{name,lat,lng},mark,vis:'place'|'memo'|'hidden',at}
  goals:[],     // {id,name,color}
  favs:[],      // {id,name,lat,lng}
  settings:{name:'わたし',periodName:'2027 春休み',start:'2027-01-26',end:'2027-04-05',speed:3,periods:[{id:'p1',name:'2027 春休み',start:'2027-01-26',end:'2027-04-05'}],cur:'p1'}
};
// 古いデータ（期間が1つだけ）を、名前つきの期間の一覧に直す
function fixSettings(s){s={...DEFAULT.settings,...s};if(!s.periods||!s.periods.length){s.periods=[{id:'p1',name:s.periodName||'2027 春休み',start:s.start,end:s.end}];s.cur='p1'}
  const p=s.periods.find(x=>x.id===s.cur)||s.periods[0];s.cur=p.id;s.periodName=p.name;s.start=p.start;s.end=p.end;return s}
const clone=o=>JSON.parse(JSON.stringify(o));

class BaseStore{
  constructor(){this.D=clone(DEFAULT);this.friends=[];this.subs=[];this.user=null;this.groups=[]}
  onChange(cb){this.subs.push(cb)}
  emit(){this.subs.forEach(f=>f())}
  newId(){return uid()}
}

class LocalStore extends BaseStore{
  constructor(){super();this.mode='local';
    try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s)this.D={...clone(DEFAULT),...s,settings:fixSettings(s.settings||{})}}catch(e){}}
  async init(){}
  persist(){localStorage.setItem(KEY,JSON.stringify(this.D));this.emit()}
  async saveRecord(r){upsert(this.D.records,r);this.persist()}
  async deleteRecord(id){this.D.records=this.D.records.filter(r=>r.id!==id);this.persist()}
  async saveGoal(g){upsert(this.D.goals,g);this.persist()}
  async deleteGoal(id){this.D.goals=this.D.goals.filter(g=>g.id!==id);this.D.records.forEach(r=>r.goals=(r.goals||[]).filter(x=>x!==id));this.persist()}
  async saveFav(f){upsert(this.D.favs,f);this.persist()}
  async deleteFav(id){this.D.favs=this.D.favs.filter(f=>f.id!==id);this.persist()}
  async saveSettings(s){this.D.settings=fixSettings({...this.D.settings,...s});this.persist()}
  async replaceAll(d){this.D={...clone(DEFAULT),...d};this.persist()}
}
function upsert(arr,x){const i=arr.findIndex(a=>a.id===x.id);if(i<0)arr.push(x);else arr[i]=x}

// ---- Firebase ----
const V='10.12.2',B=`https://www.gstatic.com/firebasejs/${V}/`;
class FirebaseStore extends BaseStore{
  constructor(cfg){super();this.mode='firebase';this.cfg=cfg;this.ready=false;this.unsubs=[]}
  async init(){
    const [app,auth,fs]=await Promise.all([import(B+'firebase-app.js'),import(B+'firebase-auth.js'),import(B+'firebase-firestore.js')]);
    this.fs=fs;this.A=auth;
    const a=app.initializeApp(this.cfg);this.auth=auth.getAuth(a);this.db=fs.getFirestore(a);
    await new Promise(res=>{auth.onAuthStateChanged(this.auth,async u=>{this.user=u;this.stopListen();
      if(u)await this.listen();else{this.D=clone(DEFAULT);this.friends=[];this.groups=[]}
      this.ready=true;this.emit();res()})});
  }
  async signIn(){const p=new this.A.GoogleAuthProvider();await this.A.signInWithPopup(this.auth,p)}
  async signOut(){await this.A.signOut(this.auth)}
  stopListen(){this.unsubs.forEach(f=>f());this.unsubs=[]}
  ref(...p){return this.fs.doc(this.db,...p)}
  async listen(){const {onSnapshot,collection,setDoc}=this.fs;const me=this.user.uid;
    const uref=this.ref('users',me);
    this.unsubs.push(onSnapshot(uref,s=>{const d=s.data()||{};
      this.D.goals=d.goals||[];this.D.favs=d.favs||[];this.D.settings=fixSettings(d.settings||{});
      const gs=d.groups||[];if(JSON.stringify(gs)!==JSON.stringify(this.groups)){this.groups=gs;this.listenGroups()}
      if(!s.exists())setDoc(uref,{settings:{...DEFAULT.settings,name:this.user.displayName||'わたし'},goals:[],favs:[],groups:[]});
      this.emit()}));
    this.unsubs.push(onSnapshot(collection(this.db,'users',me,'records'),q=>{this.D.records=q.docs.map(d=>d.data());this.emit()}));
  }
  listenGroups(){const {onSnapshot,collection}=this.fs;(this.gunsubs||[]).forEach(f=>f());this.gunsubs=[];const per={};
    this.groups.forEach(g=>{this.gunsubs.push(onSnapshot(collection(this.db,'groups',g,'shared'),q=>{
      per[g]=q.docs.map(d=>d.data()).filter(x=>x.owner!==this.user.uid);
      const all={};Object.values(per).flat().forEach(x=>all[x.owner+'/'+x.rid]=x);this.friends=Object.values(all);this.emit()},()=>{}))})}
  async userDoc(patch){await this.fs.setDoc(this.ref('users',this.user.uid),patch,{merge:true})}
  sharedOf(r){if(r.vis==='hidden')return null;const s={owner:this.user.uid,ownerName:this.D.settings.name,rid:r.id,date:r.date,kind:r.kind,mark:r.mark||'',place:r.place};if(r.vis==='memo')s.memo=r.memo;return s}
  async syncShared(r,del){const {setDoc,deleteDoc}=this.fs;const sid=this.user.uid+'_'+r.id;
    await Promise.all(this.groups.map(g=>{const ref=this.ref('groups',g,'shared',sid);const s=del?null:this.sharedOf(r);return s?setDoc(ref,s):deleteDoc(ref).catch(()=>{})}))}
  async saveRecord(r){upsert(this.D.records,r);this.emit();await this.fs.setDoc(this.ref('users',this.user.uid,'records',r.id),r);await this.syncShared(r)}
  async deleteRecord(id){const r=this.D.records.find(x=>x.id===id);this.D.records=this.D.records.filter(x=>x.id!==id);this.emit();
    await this.fs.deleteDoc(this.ref('users',this.user.uid,'records',id));if(r)await this.syncShared(r,true)}
  async saveGoal(g){upsert(this.D.goals,g);this.emit();await this.userDoc({goals:this.D.goals})}
  async deleteGoal(id){this.D.goals=this.D.goals.filter(g=>g.id!==id);await this.userDoc({goals:this.D.goals});
    for(const r of this.D.records)if((r.goals||[]).includes(id))await this.saveRecord({...r,goals:r.goals.filter(x=>x!==id)})}
  async saveFav(f){upsert(this.D.favs,f);this.emit();await this.userDoc({favs:this.D.favs})}
  async deleteFav(id){this.D.favs=this.D.favs.filter(f=>f.id!==id);this.emit();await this.userDoc({favs:this.D.favs})}
  async saveSettings(s){this.D.settings=fixSettings({...this.D.settings,...s});this.emit();await this.userDoc({settings:this.D.settings})}
  async replaceAll(d){await this.userDoc({goals:d.goals||[],favs:d.favs||[],settings:{...this.D.settings,...(d.settings||{})}});for(const r of d.records||[])await this.saveRecord(r)}
  // 友達グループ：招待コード＝グループID
  async createGroup(){const gid=uid()+uid();await this.fs.setDoc(this.ref('groups',gid),{members:[this.user.uid],names:{[this.user.uid]:this.D.settings.name}});await this.joined(gid);return gid}
  async joinGroup(gid){const {updateDoc,arrayUnion}=this.fs;await updateDoc(this.ref('groups',gid),{members:arrayUnion(this.user.uid),['names.'+this.user.uid]:this.D.settings.name});await this.joined(gid)}
  async joined(gid){const gs=[...new Set([...this.groups,gid])];await this.userDoc({groups:gs});this.groups=gs;this.listenGroups();for(const r of this.D.records)await this.syncShared(r)}
}

window.Store={create(){const cfg=window.FIREBASE_CONFIG;return cfg&&cfg.apiKey?new FirebaseStore(cfg):new LocalStore()},LocalStore,KEY};
})();
