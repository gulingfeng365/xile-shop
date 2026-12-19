import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {SourceTextModule} from 'node:vm';

const read=(k,p)=>readFileSync(process.env[k]??new URL(p,import.meta.url),'utf8');
const pocket=read('XILE_PICKUP_POCKET','../../site/city2d-pocket.js');
const jobs=read('XILE_PICKUP_JOBS','../../site/city2d-jobs.js');
const storage=read('XILE_PICKUP_STORAGE','./storage.mjs');
const model=read('XILE_PICKUP_MODEL','./model.mjs');
const moduleOf=x=>import('data:text/javascript;base64,'+Buffer.from(x).toString('base64'));
function cut(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)}
const {counters,loanItemName}=await moduleOf(cut(jobs,'export const counters=','export const emotes='));
const {readState}=await moduleOf(storage);
const playerView=new Function('const sceneCondition=()=>null;\n'+cut(model,'function playerView(','export function view(')+'\nreturn playerView;')();
const snapshotRole='fixture-legacy-owner',proof='fixture-verified-current-role-a';
async function reopenOld(record){
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE society_world(version INTEGER, body TEXT); CREATE TABLE society_entities(revision INTEGER, body TEXT, kind TEXT, entity_id TEXT);');
 db.prepare('INSERT INTO society_world VALUES(?,?)').run(7,JSON.stringify({people:{
  [snapshotRole]:{generation:1,bag:{},carried:record}
 }}));
 try{
  const get=()=>readState({prepare(sql){return {all:()=>({results:db.prepare(sql).all()})}}});
  const before=await get(),me=playerView(before.state.people[snapshotRole],1700000000000);
  assert.equal(before.version,7);assert.deepEqual(me.carried,record);
  const after=await get();assert.deepEqual(after,before);
  return {readOnly:true,preview:false,visualReturnScope:proof,me,paused:false,tick:0,
   firms:[{name:'喜乐城市政厅',open:true,visitTick:0}]};
 }finally{db.close()}
}

function node(text=''){
 return {str:text,children:[],dataset:{},hidden:false,get textContent(){return this.str+this.children.map(x=>x.textContent).join('')},
 set textContent(s){this.str=s;this.children=[]},append(x){x.parent=this;this.children.push(x)},
 prepend(x){x.parent=this;this.children.unshift(x)},replaceChildren(){this.str='';for(const c of this.children)c.parent=null;this.children=[]},
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);this.parent=null}};
}
function openBag(first,startingScope=proof){
 let live=first,scope=startingScope;
 const element=node(),queries=[],open={};
 const dialog={open:false,querySelector:()=>null,showModal(){this.open=true}};
 const doc={hidden:false,createElement:()=>node()};
 const run=new Function('env',
 `const {doc,dialog,open,element,queries,counters,loanItemName,getState,getScope,node}=env;
 const document=doc,state=getState,officialIdentity=getScope,official=true,localEnabled=true,notebookKey='owned-notebook',key='';
 const equipment=element,mapItems=node(),ownerGear=node(),toolsTitle=node(),publicKit=node(),list=node();
 const mapBackpackRows=()=>[],industries={},atCounter=()=>true,loanArt=()=>node(),statePosition=()=>null;
 const cabinetVisit=()=>({firm:0,title:'夹具不运行协作',city:0,to:0}),useButton=(h,t)=>{const b=node(t);h.append(b);return b;};
 const catalogue=()=>node(),supplies=()=>{},clear=()=>{},refreshShelf=()=>{},refreshOwnerEquipment=()=>{};
 const ownerSuperWalkIntended=()=>false,ownerSuperWalkAllowed=()=>false,ownerSuperWalkScope=()=>null;
 const save=cmd=>{queries.push(cmd);throw Error('Private props must not be mutated in this fixture.')};
 `+cut(pocket,' let ownerGearBusy=','  const superWalkOn=ownerSuperWalkIntended();')+
 `  ownerSuperWalkIntended();ownerSuperWalkAllowed();ownerSuperWalkScope();
 }
 wornProtection={update(){},clear(){}};
 `+cut(pocket,' function renderMapBag(){',' const officialUse=')+
 cut(pocket,' open.onclick=()=>{',' for(const [item,name,hint]')+
 `\nreturn {refresh:syncOwnerEquipment};`)({doc,dialog,open,element,queries,counters,loanItemName,getState:()=>live,getScope:()=>scope,node});
 open.onclick();
 return {scope:v=>{scope=v},frame:v=>{live=v},refresh:run.refresh,report:()=>element.textContent,queries}
}

const found=(packed=true)=>({firm:0,ticket:43,at:1700000000000,found:true,...(packed?{packed:true}:{})});

test('the original reopened formal bag shows the recognized old saved umbrella as picked up, not ordinary possession only',async()=>{
 const old=await reopenOld(found());const r=openBag(old);
 assert.match(r.report(),/折叠伞 · 已收纳 · 拾获，待交回/);
 assert.deepEqual(r.queries,[]);assert.deepEqual(old.me.carried,found());
});
test('the legacy unfilled packed field keeps the original hand state and the real pickup origin',async()=>{
 const r=openBag(await reopenOld(found(false)));
 assert.match(r.report(),/折叠伞 · 手持 · 拾获，待交回/);assert.deepEqual(r.queries,[]);
});
test('read-only pickup annotation is withheld on missing or different confirmed scope and clears if identity changes',async()=>{
 const old=await reopenOld(found());
 for(const scope of [null,'fixture-verified-current-role-b']){
  const rejected=openBag(old,scope);
  assert.doesNotMatch(rejected.report(),/拾获，待交回/);assert.deepEqual(rejected.queries,[]);
 }
 const r=openBag(old);assert.match(r.report(),/拾获，待交回/);
 r.scope('fixture-verified-current-role-b');r.refresh();
 assert.doesNotMatch(r.report(),/拾获，待交回/);assert.deepEqual(r.queries,[]);
});
test('the same already-registered old umbrella retains hand and packed labels without being called picked up',async()=>{
 for(const packed of [false,true]){
  const row={firm:0,ticket:14,missing:false,packed},view=await reopenOld(row),r=openBag(view);
  assert.match(r.report(),packed?/折叠伞 · 已收纳 · 已登记领用/:/折叠伞 · 手持 · 已登记领用/);
  assert.doesNotMatch(r.report(),/拾获，待交回/);assert.deepEqual(r.queries,[]);
  const noProof=openBag(view,null);
  assert.doesNotMatch(noProof.report(),/已登记领用|拾获，待交回/);assert.deepEqual(noProof.queries,[]);
 }
});
test('whole pocket module parses',()=>{new SourceTextModule(pocket)});
