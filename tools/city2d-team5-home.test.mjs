import assert from 'node:assert/strict';
import test from 'node:test';
process.env.CITY_NATIONAL='1';
const {apartment,wards}=await import('../site/city2d-atlas.js');
const {generate}=await import('../site/city2d-build-model.js');
const {shiftMs}=await import('../site/city2d-jobs.js');
const {activeHousing,matchesHomeAddress,housingNotice,homeReturnFeet,confirmedHomeLoss}=await import('../site/city2d-housing-return.js');
const {localHomeLease,readHome,homeInterior,freeHomeChange}=await import('../site/city2d-home-interior.js');
const {homeMarketView,settleHome}=await import('../development/society/home-market.mjs');

const scope='a'.repeat(64),ordinary={exit:[420,490,'出口'],stairs:[630,450,'楼梯'],service:[420,250,'值班台']};
const house=apartment(6),unit=house.id+':4',lot={plotId:house.id,use:'residential'};
const plan=generate(unit),snapshot={unit,city:house.city,revision:1,plan,canEdit:true,layoutScope:'b'.repeat(64)};
const fresh=()=>({tick:120,people:{actor:{}},firms:Array.from({length:63*12},()=>({open:true,cash:100000}))});
const present=s=>({me:s.people.actor,tick:s.tick,trafficClock:{worldMs:s.tick*shiftMs,paused:false},paused:false});
function transaction(s,[unit,rent,buy],op){
 const m=homeMarketView(s,'actor');
 return settleHome(s,'actor',{type:'homeMarket',op,unit,revision:m.revision,serial:m.sale?.serial,
  price:op==='rent'?rent:op==='buy'?buy:m.sale.price})
}

test('逐户核对全部挂牌住房和门牌，旧租约只在一楼有效',()=>{
 const quotes=homeMarketView(fresh(),'actor').quotes;
 assert.equal(quotes.length,1890);assert.equal(wards.length,quotes.length);
 const levels=new Set();
 for(const [unit,price] of quotes){
  const s=fresh(),address=apartment(unit);
  settleHome(s,'actor',{type:'homeMarket',op:'rent',unit,revision:0,price});
  const lease=activeHousing(present(s)),floor=lease.floor;
  levels.add(floor);
  const read=l=>localHomeLease({scope,lease:l,tick:s.tick,plotId:address.id,room:address.id+':'+floor},apartment);
  assert.equal(read(lease)?.unit,address.id+':'+floor);
  for(const change of [{door:'other'},{room:floor+'02'},{home:''},{city:-1},{until:s.tick},{floor:0}]){
   assert.equal(read({...lease,...change}),null)
  }
 }
 assert.deepEqual([...levels].sort(),[1,4]);
 assert.equal(matchesHomeAddress(house,{city:house.city,until:150},1),true);
 assert.equal(matchesHomeAddress(house,{city:house.city,until:150},4),false);
 assert.equal(matchesHomeAddress(house,{city:house.city,until:150,room:'101'},1),false);
 assert.equal(matchesHomeAddress({},null,1),false);
});

test('产权序号、回购、租期和门厅指引均跟随正式房源记录',()=>{
 const s=fresh(),quote=homeMarketView(s,'actor').quotes.find(([n])=>n===6);
 const [paid]=transaction(s,quote,'buy');
 assert.equal(paid,-quote[2]);
 const data=present(s);
 assert.equal(activeHousing(data).until,'owner-1');
 assert.equal(housingNotice(lot,1,data).up,4);
 assert.match(housingNotice(lot,4,data).line,/401 室\n自有住房/);
 assert.equal(housingNotice({...lot,closed:true},1,data),null);
 assert.equal(housingNotice({...lot,plotId:'road-1234'},1,data),null);
 const forged={...data,me:{...data.me,homeRevision:7,lease:{unit:0,city:0,until:200}}};
 assert.equal(activeHousing(forged),null);
 assert.equal(housingNotice(lot,1,forged).up,undefined);
 assert.equal(transaction(s,quote,'sell')[0],Math.floor(-paid*.9));
 assert.equal(activeHousing(present(s)),undefined);
 transaction(s,quote,'rent');
 const lease=present(s);
 assert.equal(housingNotice(lot,1,lease).up,4);
 lease.trafficClock.worldMs=lease.me.lease.until*shiftMs;
 assert.equal(housingNotice(lot,1,lease).up,undefined);
 assert.match(housingNotice(lot,1,lease).line,/到期/);
});

const gradient=()=>({addColorStop(){}});
const ctx=new Proxy({createLinearGradient:gradient,createRadialGradient:gradient},{get:(o,k)=>o[k]??(()=>{})});
function interior(t){
 const previous=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>ctx}),hidden:false};
 t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document});
 return homeInterior(snapshot,ordinary)
}

test('装修回执只接受原户型、原件与免费饰面',()=>{
 assert.deepEqual(readHome(snapshot,{unit,city:0},ordinary),snapshot);
 for(const mutate of [p=>p.price=1,p=>p.labels={'1_1':'假招牌'},p=>p.items[0].asset='new',
  p=>p.items[0].kind='tv',p=>p.items[0].id='new',p=>p.walls[0].x++,p=>p.items[0].x=Infinity,
  p=>Object.assign(p.items[0],{x:610,y:431})]){
  const draft=structuredClone(plan);mutate(draft);
  assert.ok(freeHomeChange(plan,draft,ordinary));
  assert.equal(readHome({...snapshot,plan:draft},{unit,city:0},ordinary),null)
 }
});

test('已核实室内才能恢复家具旁落脚点，不覆盖移动或不匹配的房间',t=>{
 const view=interior(t),[x,y]=view.stops['home-furn-sofa'];
 const saved={scene:'indoor',floor:4,locationId:house.id,x,y};
 assert.deepEqual(homeReturnFeet(saved,view,420,490),[x,y]);
 for(const wrong of [{scene:'street'},{floor:1},{floor:'4'},{x:380,y:180},{y:NaN},{locationId:apartment(5).id}])
  assert.equal(homeReturnFeet({...saved,...wrong},view,420,490),null);
 assert.equal(homeReturnFeet(saved,view,420,480),null);
 for(const [id,[u,v]] of Object.entries(view.stops))assert.equal(view.near(u,v),id);
 const use=kind=>{const key='home-furn-'+kind;return view.use(key,...view.stops[key].slice(0,2))};
 assert.equal(view.use('home-furn-sofa',420,490),undefined);
 assert.equal(view.seated(x,y),false);
 assert.match(use('sofa'),/坐下/);assert.equal(view.seated(x,y),true);
 assert.equal(view.seated(x+1,y),false);assert.equal(view.seated(x,y),false);
 assert.match(use('chair'),/坐下/);assert.match(use('chair'),/结束/);
 assert.match(use('lamp'),/关灯/);assert.match(use('lamp'),/开灯/);
 assert.match(use('plant'),/花开/);assert.match(use('plant'),/已经/);
 assert.match(use('tv'),/看电视/);
 view.drawUse(ctx,...view.stops['home-furn-tv'].slice(0,2),performance.now()+2000)
});

test('床和餐桌明示消耗，保留一次提交和退出语义',async t=>{
 const view=interior(t),commands=[],notes=[];
 let data={paused:false,tick:28,me:{energy:30,bag:{6:1},servings:1}};
 const ui={
  society:{tradeSnapshot:()=>data,visualReturnScope:()=>scope,live:()=>true,sessionRejected:()=>false,
   async compete({type}){
    commands.push(type);data=structuredClone(data);
    if(type==='rest'){data.me.rested=data.tick;data.me.energy+=30}
    if(type==='eatServing'){data.me.servings--;data.me.energy+=18}
    if(type==='eat'){data.me.bag[6]--;data.me.energy=100}
    data.me.history=[type];return data
   }},
  online:{refresh:async()=>true,confirmedFooting:()=>true},
  modal:{showModal(){this.open=true},addEventListener(_,fn){this.onclose=fn},close(){this.open=false;this.onclose?.();this.onclose=null}},
  body:{},title:{},visit:{},actions:{replaceChildren(...nodes){this.buttons=nodes},contains(b){return this.buttons.includes(b)}},
  button:(label,click)=>({label,click}),tell:s=>notes.push(s),current:()=>true,clearInput(){}
 };
 const show=kind=>{
  const key='home-furn-'+kind;view.use(key,...view.stops[key].slice(0,2),ui);
  return ui.actions.buttons
 };
 const select=(kind,pattern)=>show(kind).find(b=>pattern.test(b.label));
 select('table',/离开/).click();assert.deepEqual(commands,[]);
 const b=select('table',/分餐/);await Promise.all([b.click(),b.click()]);assert.deepEqual(commands,['eatServing']);
 data.me.work={};assert.equal(show('bed').length,1);delete data.me.work;
 await select('bed',/休息/).click();assert.equal(show('bed').length,1);
 await select('table',/营养餐/).click();assert.equal(show('table').length,1);
 assert.deepEqual(commands,['eatServing','rest','eat']);assert.deepEqual(notes,commands);
});

test('只有已经核实的住房变化才能清除该户草稿',()=>{
 const s=fresh(),quote=homeMarketView(s,'actor').quotes.find(([n])=>n===6);
 transaction(s,quote,'rent');
 const data=present(s),lease=data.me.lease,binding={scope,city:house.city,unit,until:lease.until};
 for(const sample of [null,data,{...data,paused:true},{...data,trafficClock:null}])
  assert.equal(confirmedHomeLoss(binding,sample,scope),false);
 assert.equal(confirmedHomeLoss(binding,data,null),false);
 const nextScope='f'.repeat(64);
 assert.equal(confirmedHomeLoss(binding,data,nextScope),false);
 Object.assign(data,{readOnly:true,preview:false,visualReturnScope:scope});
 assert.equal(confirmedHomeLoss(binding,data,nextScope),false);
 assert.equal(confirmedHomeLoss(binding,{...data,visualReturnScope:nextScope},nextScope),true);
 for(const patch of [{readOnly:undefined},{preview:true},{visualReturnScope:undefined}])
  assert.equal(confirmedHomeLoss(binding,{...data,me:{},...patch},scope),false);
 data.trafficClock.worldMs=lease.until*shiftMs;
 assert.equal(confirmedHomeLoss(binding,data,scope),true);
});
