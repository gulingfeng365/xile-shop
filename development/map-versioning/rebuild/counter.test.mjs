// No game login, network, account, balance or transaction. The real floor
// supplies poses, doors and collision, and button spies own the original menus.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {byDoor} from '../../../site/city2d-development.js';
import {shopDoorNotice} from '../../../site/city2d-enterprise.js';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const {createRebuildCounter,openRebuildCounter}=await import(process.env.XILE_REBUILD_COUNTER_SOURCE?
  pathToFileURL(resolve(process.env.XILE_REBUILD_COUNTER_SOURCE)).href:'../../../site/city2d-rebuild-counter.js');
import {createFloorVisit} from '../../../site/city2d-rebuild-floor.js';
import {serviceShell} from '../../../site/city2d-rebuild-services.js';
import {mapFormat} from '../../../site/city2d-map-contract.js';
import {address} from '../../../site/city2d-jobs.js';
import {post} from '../../../site/city2d-service.js';
import {schools} from '../../../site/city2d-schools.js';
import {landmarks} from '../../../site/city2d-institutions.js';
import {housingDesign} from './housing-design.mjs';
import {walk} from './interior-visit-audit.mjs';

const pin={...mapFormat,revision:'counter-test',manifestDigest:'b'.repeat(64)};
const scope='a'.repeat(64);
const service=(id,type,source={},name=id)=>({id,name,spec:serviceShell(type),source});
function district(sector,type,city=7) {
  const {id,name}=address(city,sector);
  return service(id,type,{city,sector},name);
}

function game(lot,{level=1,units=[]}={}) {
  const b={point:[410,180],district:'test',...lot};
  const venue={...b.source,plotId:b.id,name:b.name,use:b.spec.use,measured:b};
  const visit=createFloorVisit({lot:b,level,visibleUnits:units});
  const state={identity:scope,units,pin,scene:'floor',visit,venue,b,locked:false};
  const session={
    scope,pin,floor:()=>state.visit,lot:()=>state.b,scene:()=>state.scene,
    locked:()=>state.locked,map:{pin:()=>state.pin},saved:()=>state.saved,
    async confirm(){
      const {x,y,level}=visit.pose();
      state.saved={pin,district:b.district,seq:(state.saved?.seq??0)+1,scene:'indoor',door:b.id,level,point:[x,y]};
      return {scope,pose:{...state.saved},units:state.units};
    }
  };
  const calls=[],actions={
    children:[],contains(q){return this.children.includes(q)},
    replaceChildren(...a){this.children=a},append(q){this.children.push(q)}
  };
  const fields={title:{},body:{},visit:{removeAttribute(k){delete this[k]}},rides:actions};
  class TrackedTarget extends EventTarget{
    listeners=new Map();
    addEventListener(key,fn,...rest){if(!this.listeners.has(key))this.listeners.set(key,new Set());this.listeners.get(key).add(fn);super.addEventListener(key,fn,...rest)}
    removeEventListener(key,fn,...rest){this.listeners.get(key)?.delete(fn);super.removeEventListener(key,fn,...rest)}
    count(key){return this.listeners.get(key)?.size??0}
  }
  const win=new TrackedTarget(),doc=Object.assign(new TrackedTarget(),{getElementById:k=>fields[k],defaultView:win,hidden:false});
  const modal=Object.assign(new TrackedTarget(),{ownerDocument:doc,open:false,
    showModal(){assert.equal(this.open,false);this.open=true},
    close(){this.open=false;this.dispatchEvent(new Event('close'))}});
  const call=type=>(...args)=>calls.push([type,...args]);
  const ui={modal,button:(label,click)=>({label,click}),clearInput(){},dialogAt:call('dialog'),
    society:call('society'),retail:v=>typeof state.retail==='function'?state.retail(v):state.retail??null,directoryPanel:(_,code)=>calls.push(['directory',code]),
    library:(v,i,current)=>{assert.ok(current());calls.push(['library',v.plotId,i])},
    walk:p=>{walk(visit,p);calls.push(['walk',p])}};
  const counter=createRebuildCounter({session,identity:()=>state.identity,venue:()=>state.venue,
    open(request,current){
      state.request=request;state.current=current;
      return openRebuildCounter(request,current,ui);
    }});
  function go(kind) {
    const {rooms}=visit.pose().plan;
    const q=rooms.find(q=>q.kind===kind);
    assert.ok(q,kind);
    walk(visit,q.point);
    return q;
  }
  async function open(id='counter-open'){
    assert.equal(counter.actions()[0]?.id,id);
    assert.equal(await counter.act(id),true);
    assert.ok(modal.open);
  }
  const labels=()=>actions.children.map(q=>q.label);
  function choose(label){
    const option=actions.children.find(q=>q.label===label);
    assert.ok(option,'missing '+label+' in '+labels());
    option.click();
  }
  return {state,session,visit,counter,fields,modal,win,doc,calls,go,open,choose,labels};
}

test('a real entrance offers only local directions, then the verified room opens the original menu',async()=>{
  const g=game(service('shop','supermarket',{core:true,city:0}));
  assert.equal(g.visit.near().kind,'exit');
  assert.equal(await g.counter.act('counter-open'),false);
  await g.open('counter-guide');
  assert.ok(!g.labels().includes('查看超市商品'));
  g.choose('去结算区');
  assert.equal(g.state.current(),false);
  await g.open();
  g.choose('查看超市商品');
  assert.equal(g.calls[1][0],'dialog');
  assert.equal(g.calls[1][1],'shelf');
  g.go('stock');
  const [hint]=g.counter.actions();
  assert.equal(hint.id,'counter-go');
  assert.equal(await g.counter.act(hint.id),false);
  walk(g.visit,hint.point);
  assert.equal(g.counter.actions()[0].id,'counter-open');
  walk(g.visit,g.visit.pose().plan.entry);
  assert.equal(g.visit.near().kind,'exit');
  const bank=game(service('bank','finance-service',{core:true,city:0}));
  bank.go('counter');await bank.open();bank.choose('查看原耽银行');
  assert.deepEqual(bank.calls,[['dialog','bank']]);
});

test('actual multi-use and multi-storey programmes leave stairs and exit in place',async()=>{
  const g=game(district(4,'hospital-outpatient-and-ward'));
  g.go('reception');await g.open();
  g.choose('医院护理与公共服务');
  assert.deepEqual(g.calls,[['society',7,4,undefined,5]]);
  g.go('pharmacy');await g.open();
  assert.equal(g.state.request.room.kind,'pharmacy');
  g.choose('去诊室');
  assert.equal(g.visit.pose().level,1);
  walk(g.visit,g.visit.pose().plan.core);
  assert.equal(g.visit.near().kind,'stairs');
  assert.ok(g.visit.change(2));
  assert.equal(g.visit.near().kind,'stairs');
  assert.equal(g.counter.actions()[0]?.id,'counter-go');
  g.go('office');await g.open();g.choose('查看经营');
  assert.deepEqual(g.calls.at(-1),['society',7,4,undefined,2]);
  walk(g.visit,g.visit.pose().plan.core);
  assert.ok(g.visit.change(1));
  walk(g.visit,g.visit.pose().plan.entry);
  assert.equal(g.visit.near().kind,'exit');
  assert.equal(g.counter.actions()[0]?.id,'counter-guide');
  for(const [sector,type,kind,label,section] of [
    [0,'municipal-service','counter','查看案件',4],
    [1,'community-police-service','counter','联合勤务',8],
    [7,'manufacturing-workshop','production','岗位与企业',1],
    [10,'produce-market-agricultural-service','produce','逛菜市场',5]
  ]){
    const q=game(district(sector,type));
    q.go(kind);await q.open();q.choose(label);
    assert.deepEqual(q.calls,[['society',7,sector,undefined,section]]);
  }
});

test('campus, library, service post and the institutional directory retain original keys',async()=>{
  const s=schools[204],school=game(service(s.id,'lower-secondary-school',
    {schoolIndex:s.index,schoolStage:s.stage,city:s.city},s.name));
  school.go('registration');await school.open();school.choose('学籍与升学');
  assert.deepEqual(school.calls,[['society',s.city,5,undefined,11]]);
  walk(school.visit,school.visit.pose().plan.core);
  assert.ok(school.visit.change(3));
  school.go('library');await school.open();school.choose('自然书架');
  assert.deepEqual(school.calls.at(-1),['library',s.id,1]);
  const p=post(5,2),q=game(service(p.id,'fire-rescue-public-service',{branch:p.branch,city:5},p.name));
  q.go('dispatch');await q.open();q.choose('联合勤务');
  assert.deepEqual(q.calls,[['society',5,0,undefined,8]]);
  for(const o of landmarks){
    const g=game(service(o.id,'institutional-'+o.code,{officeCode:o.code},o.name));
    g.go('counter');await g.open();
    assert.deepEqual(g.calls,[['directory',o.code]]);
    assert.equal(g.fields.visit.href,o.link);
  }
});

test('a door in the public corridor never opens an unauthorized apartment menu',async()=>{
  const spec=housingDesign({type:'midrise',grade:2,levels:5,perFloor:2,householdSize:2});
  const q=game({spec,id:'road-410',name:'公寓'},{units:['102']});
  const plan=q.visit.pose().plan;
  assert.deepEqual(plan.units.map(u=>u.room),['102']);
  const [x,y,w,h]=plan.locked[0].rect;
  assert.equal(q.visit.planTo(x+w/2,y+h/2),null);
  assert.equal(await q.counter.act('counter-open'),false);
  q.go('living');
  q.state.units=[];
  assert.equal(await q.counter.act('counter-open'),false);
  q.state.units=['102'];
  await q.open();
  assert.equal(q.state.request.unit,'102');
  assert.deepEqual(q.state.request.targets,[]);
  q.choose('查看我的家');
  assert.deepEqual(q.calls,[['dialog','home']]);
  const home=game({id:'home',name:'家',spec:housingDesign({type:'detached',grade:0,
    householdSize:1,levels:1,perFloor:1,unnumbered:true})},{units:['home']});
  home.go('living');await home.open();home.choose('查看我的家');
  assert.equal(home.state.request.unit,'home');
});

test('a changed ticket, role, floor, approach or room invalidates a pending or open menu',async()=>{
  const b=district(7,'manufacturing-workshop');
  for(const invalidate of [
    (r,g)=>{g.state.identity=null},(r,g)=>{g.state.pin={...pin,revision:'other'}},
    (r,g)=>{g.state.scene='street'},(r,g)=>{g.state.venue.closed=true},
    (r,g)=>{g.state.venue.site='derelict'},(r,g)=>{g.state.venue.city++},
    (r,g)=>{g.visit.move(0,1)},(r,g)=>{g.state.locked=true},
    r=>{r.pose.door='district-4-7'},r=>{r.pose.district='neighbour'},
    r=>{r.pose.level++},r=>{r.pose.point=[0,0]},r=>{r.pose.seq++},
    r=>{r.pose.pin={...pin,manifestDigest:'a'.repeat(64)}},r=>{r.scope='b'.repeat(64)}
  ]){
    const g=game(b),confirm=g.session.confirm;
    g.go('production');
    g.session.confirm=async()=>{const reply=await confirm();invalidate(reply,g);return reply};
    assert.equal(await g.counter.act('counter-open'),false);
    assert.equal(g.modal.open,false);assert.deepEqual(g.calls,[]);
  }
  const g=game(b);
  g.go('production');
  assert.deepEqual(await Promise.all([g.counter.act('counter-open'),g.counter.act('counter-open')]),[true,false]);
  g.state.identity='c'.repeat(64);
  g.choose('岗位与企业');
  assert.deepEqual(g.calls,[]);
  assert.equal(g.labels().length,0);
  assert.deepEqual(g.counter.actions(),[]);
});

test('retail needs a matching active registry, and a new building never borrows that door',async()=>{
  const b=district(6,'food-retail-production'),g=game(b);
  g.go('till');await g.open();
  assert.ok(!g.labels().includes('查看本店正式经营记录'));
  g.modal.close();
  g.state.retail={id:b.id,city:7,index:90,mode:'firm-food',body:'已登记'};
  await g.open();
  g.state.retail.index=91;
  g.choose('查看本店正式经营记录');
  assert.deepEqual(g.calls,[]);
  g.modal.close();
  g.state.retail={id:b.id,city:7,index:90,mode:'firm-food',body:'已登记'};
  await g.open();g.choose('查看本店正式经营记录');
  assert.deepEqual(g.calls,[['society',7,6,90,2]]);
  const other=game({...b,id:'xlb-yd-00-main-1-2'});
  other.go('till');await other.open();
  assert.equal(other.state.request.registry,null);
  assert.ok(other.labels().every(q=>q.startsWith('去')));
});

test('a verified rebuilt floor shows the original same-door food licence snapshot without granting old location writes',async()=>{
 const source=readFileSync(new URL('../../../site/city2d.js',import.meta.url),'utf8');
 const start=source.indexOf('// Only same-door verified business data'),end=source.indexOf('\nfunction desk(){',start);
 assert.ok(start>=0&&end>start);
 const read=new Function('byDoor',source.slice(start,end)+'\nreturn {officialRetailDesk,officialRetailSnapshot:typeof officialRetailSnapshot===\'function\'?officialRetailSnapshot:society=>society.tradeSnapshot()};')(byDoor);
 const parcel=byDoor.values().next().value;assert.ok(parcel);
 const b=service(parcel.id,'food-retail-production',{city:parcel.city},'isolated development food shop'),g=game(b);
 const development={[b.id]:{phase:'open',kind:1}},entries={[b.id]:{kind:1,number:'city/market/'+b.id,open:true,stock:3,price:20}};
 let received=scope;
 const society={live:()=>true,sessionRejected:()=>false,visualReturnScope:()=>g.state.identity,
   tradeSnapshot:()=>({me:{cid:'local-test'},visualReturnScope:received,enterprises:entries})};
 g.state.retail=v=>read.officialRetailDesk(v,1,true,development,read.officialRetailSnapshot(society,g.session.scope,false),shopDoorNotice);
 g.go('till');await g.open();
 assert.match(g.fields.body.textContent,/营业 · 库存 3 份 · 报价 20/);
 assert.ok(g.labels().every(x=>x.startsWith('去')));assert.deepEqual(g.calls,[]);
 g.modal.close();received='b'.repeat(64);await g.open();
 assert.doesNotMatch(g.fields.body.textContent,/报价 20|库存 3/);
 assert.match(g.fields.body.textContent,/尚待核实/);
 assert.ok(g.labels().every(x=>x.startsWith('去')));assert.deepEqual(g.calls,[]);
});

test('all retained canonical service entrances have a reachable verified room on the sealed national map',
  {skip:!process.env.REVISE_ROOT},async t=>{
    const {readArtifact}=await import('./artifact.mjs');
    const {readBlock}=await import('../../../site/city2d-rebuild-district.js');
    const a=readArtifact(process.env.REVISE_ROOT);
    const counts={};
    assert.equal(a.manifest.districts.length,296);
    for(const {id} of a.manifest.districts){
      const shard=a.district(id);
      const registered=shard.legacy.map(([door,k,,s])=>{
        if(shard.specs[k].kind!=='service')return null;
        if(s.core)return door;
        if(s.schoolIndex!=null)return 'school';
        if(s.branch!=null)return 'post';
        if(s.officeCode)return 'directory';
        if(s.sector!=null)return door.startsWith('district-')?'district':'support';
        return null;
      });
      for(const place of shard.places)for(const record of place.blocks){
        const codes=[...record[5],...record[6]];
        if(!codes.some(c=>c<0&&registered[-c-1]))continue;
        const {lots}=readBlock(shard,place,record);
        for(const [i,c] of codes.entries()){
          if(c>=0||!registered[-c-1])continue;
          const kind=registered[-c-1],b=lots[i],g=game(b);
          await g.open('counter-guide');
          const [target]=g.state.request.targets;
          assert.ok(target,b.id);
          g.choose('去'+target.label);
          await g.open();
          assert.equal(g.state.request.registry?.kind,kind,b.id);
          counts[kind]=(counts[kind]??0)+1;
        }
      }
    }
    assert.equal(counts.district,63*12);
    assert.equal(counts.post,63*2);
    assert.equal(counts.school,schools.length+1);
    assert.equal(counts.directory,landmarks.length);
    assert.equal(counts.shop,1);
    assert.equal(counts.bank,1);
    t.diagnostic(JSON.stringify({revision:a.pin.revision,...counts}));
  });

test('original signed private apartment room must clear immediately on a different role before any old button is clicked',async()=>{
 const spec=housingDesign({type:'midrise',grade:2,levels:5,perFloor:2,householdSize:2});
 const g=game({spec,id:'road-410',name:'隔离公寓'},{units:['102']});
 g.go('living');await g.open();
 assert.match(g.fields.body.textContent,/102 室.*套内/);
 assert.match(g.fields.title.textContent,/隔离公寓/);
 const old=g.fields.rides.children.find(q=>q.label==='查看我的家');assert.ok(old);
 g.state.identity='b'.repeat(64);g.win.dispatchEvent(new Event('xile-npc-communication-scope'));
 assert.doesNotMatch(g.fields.body.textContent,/102 室|套内/);
 assert.doesNotMatch(g.fields.title.textContent,/隔离公寓/);
 assert.match(g.fields.body.textContent,/原楼层资料已隐藏/);
 assert.deepEqual(g.labels(),[]);assert.equal(g.fields.visit.hidden,true);
 old.click();assert.deepEqual(g.calls,[]);assert.equal(g.counter.actions().length,0);
 assert.equal(g.win.count('xile-npc-communication-scope'),0);
 assert.equal(g.doc.count('visibilitychange'),0);
 assert.equal(g.modal.count('close'),0);
 // The earlier role only regains its separately verified legitimate room,
 // not the invalidated old button, after an explicit reopen.
 g.modal.close();g.state.identity=scope;await g.open();
 assert.equal(g.win.count('xile-npc-communication-scope'),1);
 old.click();assert.deepEqual(g.calls,[]);
 g.choose('查看我的家');assert.deepEqual(g.calls,[['dialog','home']]);
 assert.equal(g.win.count('xile-npc-communication-scope'),0);
});

test('real same-door retail readout hides on any CID/generation scope signal and on hidden tab; repeat open/close keeps one listener',async()=>{
 const b=district(6,'food-retail-production'),g=game(b);g.go('till');
 g.state.retail={id:b.id,city:7,index:90,mode:'firm-food',body:'真实原柜台报价 20 · 库存 3'};
 await g.open();assert.match(g.fields.body.textContent,/报价 20 · 库存 3/);
 // The original event is also raised for CID/generation or epoch changes,
 // so even an unchanged scope label cannot keep the prior record.
 g.win.dispatchEvent(new Event('xile-npc-communication-scope'));
 assert.doesNotMatch(g.fields.body.textContent,/报价 20|库存 3/);
 assert.deepEqual(g.labels(),[]);assert.equal(g.win.count('xile-npc-communication-scope'),0);
 g.modal.close();
 for(let i=0;i<3;i++){
  await g.open();assert.equal(g.win.count('xile-npc-communication-scope'),1);g.modal.close();
  assert.equal(g.win.count('xile-npc-communication-scope'),0);assert.equal(g.doc.count('visibilitychange'),0);
 }
 await g.open();g.doc.hidden=true;g.doc.dispatchEvent(new Event('visibilitychange'));
 assert.doesNotMatch(g.fields.body.textContent,/报价 20|库存 3/);
 assert.equal(g.doc.count('visibilitychange'),0);
 g.modal.close();g.doc.hidden=false;
 await g.open();g.choose('查看本店正式经营记录');assert.deepEqual(g.calls,[['society',7,6,90,2]]);
 assert.equal(g.win.count('xile-npc-communication-scope'),0);
});
