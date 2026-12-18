import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {create,act} from './model.mjs';
import {readState,writeState} from './storage.mjs';
import {guest,sandbox} from './preview.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {counters,cabinetVisit,industries,loanItemName} from '../../site/city2d-jobs.js';
import {mapBackpackRows,fetchOfficialBackpack,createOfficialNotebook} from '../../site/city2d-official-backpack.js';

const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const source=read('site/city2d-pocket.js');
const manifest=JSON.parse(read('development/release/r136-cabinet-notebook-action-preflight.json'));
const old=[...manifest.hunks].reverse().reduce((s,h)=>{
 assert.equal(s.split(h.next).length,2);return s.replace(h.next,h.old)
},source);
const at=1700000000000,firm=5,room='district-0-5:1';
async function fixture(t){
 const env=sandbox(),{db,XILE_DB}=env,app=world63OwnerEntry({});
 const u=await guest(db),s=create(at);t.after(()=>db.close());
 db.exec(read('database/migrations/nutrition.sql'));
 db.prepare('INSERT INTO orders(id,user_id,request_id,total,created_at) VALUES(?,?,?,?,?)')
  .run('fixture-notebook-order',u.id,'fixture',2,'2000-01-01T00:00:00Z');
 for(const [id,name] of [['notes','旅行笔记本'],['postcard','普通明信片']]){
  db.prepare('INSERT INTO order_items(id,order_id,product_id,product_name,unit_price,quantity,subtotal) VALUES(?,?,?,?,?,?,?)')
   .run('fixture-'+id,'fixture-notebook-order',id,name,1,1,1)
 }
 act(s,u.id,{type:'stride',run:false});Object.assign(s.people[u.id],{cid:'fixture-flute-owned-notebook',generation:2});
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:at,motionMs:1900,rate:1.5,paused:false,protocol:'world63-dual-phase-v1',revision:3})}});
 await XILE_DB.batch([XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
  '','national-initial-world.formal.v1','initial-national-world',0,1,at-60000),...writeState(XILE_DB,s,1)]);
 let shelfReads=0,noteReads=0,n=0;
 const origin='https://fixture-book-and-flute.invalid',base='/api/world/world63/society';
 const headers={Origin:origin,Cookie:'__Host-xile_session='+u.token,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'};
 const send=async (tail='',body)=>app.fetch(new Request(origin+base+tail,{headers,
  ...(body?{method:'POST',body:JSON.stringify({...body,...(tail?{}:{request:'fixture-book-and-flute-'+(++n)})})}:{})}),env);
 for(const [suffix,body] of [['/presence',{room,x:166,y:236}],['',{type:'counter',firm,tool:'flute',choice:'borrowTool'}]]){
  const response=await send(suffix,body);assert.equal(response.status,200)
 }
 const fetcher=(path,{method='GET'}={})=>{
  assert.equal(method,'GET');assert.ok(path.startsWith(base+'/official-backpack'));
  if(path.endsWith('?sku=notes'))noteReads++;else shelfReads++;
  return send(path.slice(base.length))
 };
 const snapshot=await (await send()).json();
 const items=(await fetchOfficialBackpack({fetcher})).items;
 return {snapshot,items,fetcher,shelfReads:()=>shelfReads,noteReads:()=>noteReads,head:()=>readState(XILE_DB),
  orderCounts:()=>[db.prepare('SELECT count(*) AS n FROM order_items').get().n,db.prepare('SELECT count(*) AS n FROM nutrition_consumption').get().n],
  commit:async cmd=>{const r=await send('',cmd);assert.equal(r.status,200);return r.json()}};
}
function span(s,a,b){
 assert.equal(s.split(a).length,2,a);const j=s.indexOf(a),k=s.indexOf(b,j+a.length);
 assert.ok(k>j,b);return s.slice(j,k)
}
function mount(code,f){
 let data=f.snapshot,scope=data.visualReturnScope;
 class E{
  constructor(kind,text){this.kind=kind;this.textContent=text;this.children=[];this.disabled=false;this.isConnected=true;}
  get childElementCount(){return this.children.length}
  append(...children){this.children.push(...children)}
  prepend(e){this.children.unshift(e)}
  detach(){this.isConnected=false;for(const node of this.children)node.detach()}
  replaceChildren(...nodes){for(const e of this.children)e.detach();this.children=nodes}
 }
 const mapItems=new E('list'),equipment=new E('section'),official=new E('ul'),status=new E('p'),
  setMarkers=[],notices=[],shelfKit=new E('section'),actions=new E('div');
 const byType={ul:official,'[data-official-actions]':actions,'[data-nutrition-status]':status};
 const fns={
  state:()=>data,scope:()=>scope,mapItems,equipment,shelf:{querySelector:s=>byType[s]},shelfKit,
  mapBackpackRows,loanItemName,cabinetVisit,counters,industries,officialItems:f.items,createOfficialNotebook,
  notebookRead:signal=>fetchOfficialBackpack({sku:'notes',fetcher:f.fetcher,signal}),
  submit:async cmd=>{const response=await f.commit(cmd);data=response;return response.me},
  make:(parent,kind,label)=>{const e=new E(kind,label);parent.append(e);return e},
  markers:setMarkers,notices
 };
 const box=new Function('f',`
  const {state,mapItems,equipment,shelf,shelfKit,mapBackpackRows,loanItemName,cabinetVisit,counters,industries,make}=f;
  const publicKit=shelfKit,toolsTitle={},list={},document={hidden:false},localEnabled=true,notebookKey='owned-notebook';
  const dialog={open:true,querySelector:()=>null,close(){this.open=false}};
  const free=()=>true,notebookAllowed=()=>true,atCounter=()=>true,officialIdentity=f.scope,officialCanConsume=()=>false;
  const syncOwnerEquipment=()=>{},catalogue=()=>make({append(){}},'details',''),supplies=()=>{},counts=()=>{};
  const createOfficialBackpackUse=()=>({pending:()=>null,busy:()=>false});
  const save=f.submit,notice=m=>f.notices.push(m),keyRead=()=>key;
  let key='';
  const set=item=>{key=item;f.markers.push(item);dialog.close()};
  const clearNotebook=()=>{notebook.reset();if(key===notebookKey)key=''};
  const loanArt=()=>{throw Error('public tool path does not use ordinary-art fixture')};
  `+span(code,' const notebookEligible=()=>{',' const notebook=official?')+
  `const notebook=f.createOfficialNotebook({identity:officialIdentity,eligible:notebookEligible,load:f.notebookRead});
  `+span(code,' function renderMapBag(){',' async function useOfficial(')+
  `\nofficialRows=f.officialItems;renderMapBag();renderOfficialRows();
  return {keyRead,renderMapBag,renderOfficialRows,hide:()=>{document.hidden=true},reveal:()=>{document.hidden=false}};
  `)(fns);
 return {...box,setMarkers,notices, data:()=>data, equip:label=>equipment.children.find(e=>e.textContent===label&&e.onclick),
  note:()=>official.children.flatMap(li=>li.children).find(e=>/旅行笔记本/.test(e.textContent)),
  other:()=>official.children.find(li=>li.textContent.startsWith('普通明信片'))};
}
const press=b=>b.onclick({currentTarget:b});

test('same authorized notebook button follows committed flute hand transitions without another inventory read',async t=>{
 for(const [code,fixed] of [[old,false],[source,true]]){
  const f=await fixture(t),p=mount(code,f),originalNote=p.note(),postcard=p.other();
  assert.equal(p.data().me.carried.tool,'flute');assert.equal(originalNote.disabled,true);
  const before=await f.head();
  await press(p.equip('收进背包'));assert.equal(p.data().me.carried.packed,true);
  assert.equal(p.note(),originalNote);assert.equal(p.note().disabled,!fixed);
  assert.equal(f.shelfReads(),1);assert.equal(f.noteReads(),0);
  if(!fixed)p.renderOfficialRows(); // reproduces why the old control needed a shelf repaint.
  await press(p.equip('拿到手里'));assert.equal(p.data().me.carried.packed,false);
  assert.equal(p.note().disabled,fixed);
  if(fixed){assert.equal(p.note(),originalNote);assert.equal(p.other(),postcard)}
  assert.equal(f.shelfReads(),1);assert.equal(f.noteReads(),0);
  assert.equal((await f.head()).version,before.version+2);assert.deepEqual(f.orderCounts(),[2,0]);
 }
});
test('with the flute genuinely packed, explicit owner-only notebook use still needs exactly one new official GET',async t=>{
 const f=await fixture(t),p=mount(source,f);
 await press(p.equip('收进背包'));const before=await f.head();
 p.hide();await press(p.note());assert.equal(f.noteReads(),0,'hidden input cannot start note read');
 p.reveal();assert.equal(p.note().disabled,false);await press(p.note());
 assert.equal(f.noteReads(),1);assert.equal(f.shelfReads(),1);
 assert.deepEqual(p.setMarkers,['owned-notebook']);assert.equal((await f.head()).version,before.version);
 assert.equal(p.data().me.carried.packed,true);
 assert.deepEqual(f.orderCounts(),[2,0]);
});
