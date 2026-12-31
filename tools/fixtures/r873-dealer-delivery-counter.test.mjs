import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {composeR873DeliveryCounter,restoreR873DeliveryCounter} from './r873-dealer-delivery-counter.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
const release=JSON.parse(fs.readFileSync(new URL('./r873-dealer-delivery-counter-release.json',import.meta.url),'utf8'));
const sources=new Map(),parents=new Map();
test('exact packed R873 assets, reversible source composition, preserve all other signed V2 map modules and JS syntax',()=>{
 assert.deepEqual(release.assets.map(x=>x.path),['/city2d-society.js','/city2d.js','/open-world.html']);
 assert.equal(release.mapManifest.length,66);
 for(const a of release.assets){const gz=Buffer.from(a.gzip,'base64'),s=gunzipSync(gz).toString();assert.equal(sha(gz),a.gzipSha);assert.equal(sha(s),a.sha);
  const old=restoreR873DeliveryCounter(a.path,s,a.sha,a.parent),next=composeR873DeliveryCounter(a.path,old,a.parent);assert.equal(next.source,s);assert.equal(next.edits,a.edits);
  sources.set(a.path,s);parents.set(a.path,old);
  if(a.path.endsWith('.js')){const r=spawnSync(process.execPath,['--input-type=module','--check'],{input:s,encoding:'utf8'});assert.equal(r.status,0,r.stderr)}
 }
 const old=parents.get('/city2d-society.js'),s=sources.get('/city2d-society.js');
 const x=t=>t.slice(t.indexOf('function dealerTransactionReadiness'),t.indexOf('function mountOriginalDealerReadiness'));
 assert.equal(x(old),x(s),'unchanged transaction eligibility');assert.ok(s.includes('实体汽车展厅'));assert.ok(!s.includes('导航至本城实际车行'));
 const m=sources.get('/city2d.js');assert.ok(m.includes('crossingwait')||sources.get('/open-world.html').includes('crossingwait-r872-v1'));assert.ok(m.includes("if(source==='vehicle-delivery-counter')return openVehicleDeliveryRoute(target);"));
});
const mapRoot=process.env.WORLD63_R873_DEALER_MAP_ROOT;
test('all63 actual original signed V2 delivery counters; exact finder, stale route, missing counter and bank-gate regressions',{skip:!mapRoot},async()=>{
 process.env.CITY_NATIONAL='1';
 for(const item of release.mapManifest){const b=fs.readFileSync(resolve(mapRoot,item.path.slice(1)));assert.equal(sha(b),item.sha,item.path)}
 const m=sources.get('/city2d.js'),so=sources.get('/city2d-society.js');
 assert.equal(m.slice(m.indexOf('function resolveVehicleDeliveryCounter'),m.indexOf('// Only Finder display/search')),"function resolveVehicleDeliveryCounter(target,{address,world,freightPickupCounter,resolveMapAccess}){\n if(!target||typeof target.id!=='string'||!/^district-(0|[1-9][0-9]?)-8$/.test(target.id))return null;\n const city=Number(target.id.split('-')[1]);\n if(!Number.isSafeInteger(city)||city<0||city>=63||typeof address!=='function'||!world||typeof freightPickupCounter!=='function'||typeof resolveMapAccess!=='function')return null;\n const original=address(city,8);\n if(!original||target.id!==original.id||target.i!==original.i||target.j!==original.j||target.name!==original.name)return null;\n const counter=freightPickupCounter(world,target.id);\n if(!counter||counter.id!==target.id||counter.city!==city||typeof counter.name!=='string'||!Array.isArray(counter.point)||counter.point.length!==2||!counter.point.every(Number.isFinite))return null;\n const access=resolveMapAccess(counter.name,counter.point,{approximate:false});\n if(!access||access.approximate!==false||access.name!==counter.name||!Array.isArray(access.point)||access.point[0]!==counter.point[0]||access.point[1]!==counter.point[1])return null;\n return {...access,id:counter.id,city};\n}\nfunction openVehicleDeliveryRoute(target){\n const scope=society?.visualReturnScope();\n const current=()=>world63OwnerPlay&&typeof scope==='string'&&/^[a-f0-9]{64}$/.test(scope)&&scope===society?.visualReturnScope()&&society?.live()===true&&!society.sessionRejected()&&!document.hidden&&!inDetention();\n const resolve=()=>current()?resolveVehicleDeliveryCounter(target,{address,world,freightPickupCounter,resolveMapAccess}):null;\n const selected=resolve();\n if(!selected)return false;\n $('society').close();\n openDestinationFinder({selected,resolve,driving:false});\n return true;\n}\n");
 assert.equal(m.slice(m.indexOf('function resolveMapAccess('),m.indexOf('\nfunction finderEntrance',m.indexOf('function resolveMapAccess('))),"function resolveMapAccess(name,point,{approximate=true,safeArea=null}={}){\n if(!Number.isFinite(point?.[0])||!Number.isFinite(point?.[1]))return null;\n const tile=world.at(point[0],point[1]);\n if(!tile)return null;\n const exact=resolveSafeDestination(name,point,(u,v)=>walkable(u,v,0),{approximate:false,safeArea});\n if(exact||!approximate||tile.lake||tile.network?.tunnel)return exact;\n return resolveSafeDestination(name,point,(u,v)=>walkable(u,v,0),{approximate:true,\n  safeArea:(u,v)=>world.at(u,v)===tile&&publicAreaGround(u,v)&&(!safeArea||safeArea(u,v))});\n}");
 assert.equal(so.slice(so.indexOf('const dealerMoney'),so.indexOf('function responseFormat')),"const dealerMoney=n=>Number.isSafeInteger(n)&&n>=0;\nfunction dealerTransactionReadiness(data,city,price=null){\n const account=data?.account,me=data?.me,validCity=Number.isSafeInteger(city)&&city>=0&&city<63;\n const dealer=validCity&&Array.isArray(data?.firms)?data.firms[city*12+8]:null;\n const exactDealer=dealer?.city===city&&dealer?.sector===8;\n const bank=!account?'missing':account.frozen===true||account.frozen===1?'frozen':\n  (account.frozen===false||account.frozen===0)&&dealerMoney(account.deposit)?'ready':'unverified';\n const available=exactDealer&&dealer.open===true&&!dealer.sealed;\n const funds=bank==='ready'?account.deposit:null;\n let reason=!data||!me||!validCity?'scope-unavailable':data.paused!==false?'paused':\n  me.caravan?'already-titled':bank!=='ready'?'bank-'+bank:!available?'dealer-unavailable':\n  price!==null&&(!dealerMoney(price)||price<=0)?'price-unverified':price!==null&&funds<price?'insufficient':'ready';\n return Object.freeze({bank,available:!!available,funds,reason,ready:reason==='ready',shortfall:reason==='insufficient'?price-funds:null});\n}\nfunction mountOriginalDealerReadiness({data,city,card,el,button,visitDelivery,refresh,active,current,canNavigate=()=>active()&&current()}){\n if(typeof card!=='function'||typeof el!=='function'||typeof button!=='function'||\n  typeof visitDelivery!=='function'||typeof refresh!=='function'||typeof active!=='function'||typeof current!=='function')return null;\n const view=dealerTransactionReadiness(data,city),box=card('汽车业务办理条件','使用现有原耽银行、原汽车业务报价和原登记车位。不会自动开户、扣款或召唤汽车。');\n const status=el(box,'p');status.setAttribute('role','status');\n const text=v=>v.bank==='missing'?'你尚未开户。请先通过原耽银行自愿开户，并存入足够联邦币。':\n  v.bank==='frozen'?'你的银行账户已冻结，不能办理租购；请到原耽银行核实。':\n  v.bank==='unverified'?'当前账户尚未核验，暂不办理租购。':\n  '银行存款 '+v.funds+' 联邦币。';\n status.textContent=text(view)+(view.available?' 本城原汽车业务报价可用。':' 本城原汽车业务暂不可办理。')+\n  (view.reason==='paused'?' 世界未处于可交易状态。':'');\n const bank=el(box,'a','进入原耽银行 ↗');bank.href='/bank';bank.target='_blank';bank.rel='noopener noreferrer';\n bank.addEventListener('click',event=>{if(!active()||!current())event.preventDefault()});\n const routeStatus=el(box,'p','当前正式地图尚未登记可核实的实体汽车展厅。车辆交付、提车在原货运站办事点，不能把货运站当作4S店。');routeStatus.setAttribute('role','status');\n const nav=button(box,'导航至本城车辆交付办事点（货运站）',()=>{\n  if(nav.isConnected===false)return;\n  if(!canNavigate()||!Number.isSafeInteger(city)||city<0||city>=63){routeStatus.textContent='当前角色、城市或操作正在切换，请刷新后重试。';return}\n  routeStatus.textContent='正在核对实际车辆交付办事点…';\n  if(!visitDelivery(city)){routeStatus.textContent='本城车辆交付办事点目前没有可核实的可步行入口，未启动导航。';return}\n  routeStatus.textContent='已打开车辆交付办事点的路线规划，请选择出行方式。';\n });\n nav.type='button';\n const reload=button(box,'刷新账户及实际报价',()=>{if(active()&&current())void refresh()});\n reload.type='button';\n el(box,'p','日租仅取得使用权；全款购车走原本人车辆登记。交车、实际到场、提车和停车仍由原服务端核验。家庭成员共享、驾照和自动购车是另行验证的权限。');\n return Object.freeze({view,canPay(price){return dealerTransactionReadiness(data,city,price).ready}});\n}\n\n");
 assert.equal(so.slice(so.indexOf('function visitVehicleDelivery'),so.indexOf('\n // The action guard',so.indexOf('function visitVehicleDelivery'))),"function visitVehicleDelivery(c){\n  if(!Number.isSafeInteger(c)||c<0||c>=63)return false;\n  return travel(address(c,8),false,'vehicle-delivery-counter')===true\n }");
 const get=name=>import(pathToFileURL(resolve(mapRoot,name)).href);
 const {expand}=await get('city2d-roam.js'),{region,simulate}=await get('city2d-region.js'),{blocker}=await get('city2d-geometry.js'),{address}=await get('city2d-jobs.js'),{freightPickupCounter}=await get('city2d-depot-bays.js'),{resolveSafeDestination}=await get('city2d-destination-search.js');
const world=expand(region(simulate(0)),0,()=>{}),walkable=(x,y)=>!blocker('street',x,y,world,true),publicAreaGround=()=>{throw Error('approximate fallback forbidden')};
function resolveMapAccess(name,point,{approximate=true,safeArea=null}={}){
 if(!Number.isFinite(point?.[0])||!Number.isFinite(point?.[1]))return null;
 const tile=world.at(point[0],point[1]);
 if(!tile)return null;
 const exact=resolveSafeDestination(name,point,(u,v)=>walkable(u,v,0),{approximate:false,safeArea});
 if(exact||!approximate||tile.lake||tile.network?.tunnel)return exact;
 return resolveSafeDestination(name,point,(u,v)=>walkable(u,v,0),{approximate:true,
  safeArea:(u,v)=>world.at(u,v)===tile&&publicAreaGround(u,v)&&(!safeArea||safeArea(u,v))});
}
function resolveVehicleDeliveryCounter(target,{address,world,freightPickupCounter,resolveMapAccess}){
 if(!target||typeof target.id!=='string'||!/^district-(0|[1-9][0-9]?)-8$/.test(target.id))return null;
 const city=Number(target.id.split('-')[1]);
 if(!Number.isSafeInteger(city)||city<0||city>=63||typeof address!=='function'||!world||typeof freightPickupCounter!=='function'||typeof resolveMapAccess!=='function')return null;
 const original=address(city,8);
 if(!original||target.id!==original.id||target.i!==original.i||target.j!==original.j||target.name!==original.name)return null;
 const counter=freightPickupCounter(world,target.id);
 if(!counter||counter.id!==target.id||counter.city!==city||typeof counter.name!=='string'||!Array.isArray(counter.point)||counter.point.length!==2||!counter.point.every(Number.isFinite))return null;
 const access=resolveMapAccess(counter.name,counter.point,{approximate:false});
 if(!access||access.approximate!==false||access.name!==counter.name||!Array.isArray(access.point)||access.point[0]!==counter.point[0]||access.point[1]!==counter.point[1])return null;
 return {...access,id:counter.id,city};
}
function openVehicleDeliveryRoute(target){
 const scope=society?.visualReturnScope();
 const current=()=>world63OwnerPlay&&typeof scope==='string'&&/^[a-f0-9]{64}$/.test(scope)&&scope===society?.visualReturnScope()&&society?.live()===true&&!society.sessionRejected()&&!document.hidden&&!inDetention();
 const resolve=()=>current()?resolveVehicleDeliveryCounter(target,{address,world,freightPickupCounter,resolveMapAccess}):null;
 const selected=resolve();
 if(!selected)return false;
 $('society').close();
 openDestinationFinder({selected,resolve,driving:false});
 return true;
}

let closed=0,finder=null,scope='a'.repeat(64),document={hidden:false},detained=false,world63OwnerPlay=true;
const society={visualReturnScope:()=>scope,live:()=>true,sessionRejected:()=>false},inDetention=()=>detained;
const $=id=>{assert.equal(id,'society');return {close(){closed++}}},openDestinationFinder=v=>{finder=v};
const rows=[];
for(let city=0;city<63;city++){const q=address(city,8),original=freightPickupCounter(world,q.id),resolved=resolveVehicleDeliveryCounter(q,{address,world,freightPickupCounter,resolveMapAccess});
 if(original&&walkable(...original.point)){assert.ok(resolved,'actual freight counter '+city);assert.deepEqual(resolved.point,original.point);assert.equal(resolved.city,city);assert.equal(resolved.id,q.id);assert.ok(resolved.name.includes('货运站')&&resolved.name.includes('提车'));rows.push({city,id:q.id,name:resolved.name,point:resolved.point})}else assert.equal(resolved,null,'unverified original counter must withhold '+city)
}
assert.equal(rows.length,63);assert.ok(rows.find(r=>r.city===0),'city0 actual freight');
const q=address(0,8),good=rows.find(r=>r.city===0);
assert.equal(openVehicleDeliveryRoute(q),true);assert.equal(closed,1);assert.equal(finder.selected.name,good.name);assert.deepEqual(finder.selected.point,good.point);assert.equal(finder.driving,false);
assert.deepEqual(finder.resolve().point,good.point);scope='b'.repeat(64);assert.equal(finder.resolve(),null,'stale role selection withheld');scope='a'.repeat(64);
const tile=world.at(...good.point),door=tile.stops[q.id];delete tile.stops[q.id];assert.equal(finder.resolve(),null,'removed physical counter denied');assert.equal(openVehicleDeliveryRoute(q),false);assert.equal(closed,1,'panel remains open on missing point');tile.stops[q.id]=door;
assert.equal(resolveVehicleDeliveryCounter({...q,id:'district-0-7'},{address,world,freightPickupCounter,resolveMapAccess}),null);
assert.equal(resolveVehicleDeliveryCounter({...q,i:q.i+1},{address,world,freightPickupCounter,resolveMapAccess}),null);
assert.equal(resolveVehicleDeliveryCounter(q,{address,world,freightPickupCounter,resolveMapAccess:(name,point)=>({name,point:[point[0]+1,point[1]],approximate:true})}),null);
document.hidden=true;assert.equal(openVehicleDeliveryRoute(q),false);document.hidden=false;detained=true;assert.equal(openVehicleDeliveryRoute(q),false);detained=false;
const dealerMoney=n=>Number.isSafeInteger(n)&&n>=0;
function dealerTransactionReadiness(data,city,price=null){
 const account=data?.account,me=data?.me,validCity=Number.isSafeInteger(city)&&city>=0&&city<63;
 const dealer=validCity&&Array.isArray(data?.firms)?data.firms[city*12+8]:null;
 const exactDealer=dealer?.city===city&&dealer?.sector===8;
 const bank=!account?'missing':account.frozen===true||account.frozen===1?'frozen':
  (account.frozen===false||account.frozen===0)&&dealerMoney(account.deposit)?'ready':'unverified';
 const available=exactDealer&&dealer.open===true&&!dealer.sealed;
 const funds=bank==='ready'?account.deposit:null;
 let reason=!data||!me||!validCity?'scope-unavailable':data.paused!==false?'paused':
  me.caravan?'already-titled':bank!=='ready'?'bank-'+bank:!available?'dealer-unavailable':
  price!==null&&(!dealerMoney(price)||price<=0)?'price-unverified':price!==null&&funds<price?'insufficient':'ready';
 return Object.freeze({bank,available:!!available,funds,reason,ready:reason==='ready',shortfall:reason==='insufficient'?price-funds:null});
}
function mountOriginalDealerReadiness({data,city,card,el,button,visitDelivery,refresh,active,current,canNavigate=()=>active()&&current()}){
 if(typeof card!=='function'||typeof el!=='function'||typeof button!=='function'||
  typeof visitDelivery!=='function'||typeof refresh!=='function'||typeof active!=='function'||typeof current!=='function')return null;
 const view=dealerTransactionReadiness(data,city),box=card('汽车业务办理条件','使用现有原耽银行、原汽车业务报价和原登记车位。不会自动开户、扣款或召唤汽车。');
 const status=el(box,'p');status.setAttribute('role','status');
 const text=v=>v.bank==='missing'?'你尚未开户。请先通过原耽银行自愿开户，并存入足够联邦币。':
  v.bank==='frozen'?'你的银行账户已冻结，不能办理租购；请到原耽银行核实。':
  v.bank==='unverified'?'当前账户尚未核验，暂不办理租购。':
  '银行存款 '+v.funds+' 联邦币。';
 status.textContent=text(view)+(view.available?' 本城原汽车业务报价可用。':' 本城原汽车业务暂不可办理。')+
  (view.reason==='paused'?' 世界未处于可交易状态。':'');
 const bank=el(box,'a','进入原耽银行 ↗');bank.href='/bank';bank.target='_blank';bank.rel='noopener noreferrer';
 bank.addEventListener('click',event=>{if(!active()||!current())event.preventDefault()});
 const routeStatus=el(box,'p','当前正式地图尚未登记可核实的实体汽车展厅。车辆交付、提车在原货运站办事点，不能把货运站当作4S店。');routeStatus.setAttribute('role','status');
 const nav=button(box,'导航至本城车辆交付办事点（货运站）',()=>{
  if(nav.isConnected===false)return;
  if(!canNavigate()||!Number.isSafeInteger(city)||city<0||city>=63){routeStatus.textContent='当前角色、城市或操作正在切换，请刷新后重试。';return}
  routeStatus.textContent='正在核对实际车辆交付办事点…';
  if(!visitDelivery(city)){routeStatus.textContent='本城车辆交付办事点目前没有可核实的可步行入口，未启动导航。';return}
  routeStatus.textContent='已打开车辆交付办事点的路线规划，请选择出行方式。';
 });
 nav.type='button';
 const reload=button(box,'刷新账户及实际报价',()=>{if(active()&&current())void refresh()});
 reload.type='button';
 el(box,'p','日租仅取得使用权；全款购车走原本人车辆登记。交车、实际到场、提车和停车仍由原服务端核验。家庭成员共享、驾照和自动购车是另行验证的权限。');
 return Object.freeze({view,canPay(price){return dealerTransactionReadiness(data,city,price).ready}});
}


const travel=(target,navigate,source)=>{assert.equal(source,'vehicle-delivery-counter');assert.equal(navigate,false);return openVehicleDeliveryRoute(target)};
function visitVehicleDelivery(c){
  if(!Number.isSafeInteger(c)||c<0||c>=63)return false;
  return travel(address(c,8),false,'vehicle-delivery-counter')===true
 }
const elements=[],make=(parent,tag,text='')=>{const e={parent,tag,textContent:text,isConnected:true,handlers:{},setAttribute(k,v){this[k]=v},addEventListener(n,f){this.handlers[n]=f}};elements.push(e);return e};
const card=(title,desc)=>{const r=make(null,'card',title);r.desc=desc;return r},el=(p,t,v)=>make(p,t,v),button=(p,label,cb)=>{const b=make(p,'button',label);b.click=cb;return b};
let active=true,current=true,navigate=true,refreshes=0;
const data={paused:false,me:{cid:'isolated-test'},account:null,firms:Array.from({length:756},(_,i)=>({city:Math.floor(i/12),sector:i%12,open:true}))};
const view=mountOriginalDealerReadiness({data,city:0,card,el,button,visitDelivery:visitVehicleDelivery,refresh:()=>refreshes++,active:()=>active,current:()=>current,canNavigate:()=>navigate});
assert.ok(view);assert.equal(view.canPay(80),false);assert.ok(elements.some(e=>e.textContent.includes('尚未开户')));const nav=elements.find(e=>e.tag==='button'&&e.textContent.includes('车辆交付办事点'));assert.ok(nav);assert.ok(elements.some(e=>e.textContent.includes('没有')||e.textContent.includes('尚未登记可核实的实体汽车展厅')));
assert.ok(!elements.some(e=>e.tag==='button'&&e.textContent.includes('实际车行')));const before=closed;nav.click();assert.equal(closed,before+1);assert.equal(finder.selected.name,good.name);
navigate=false;nav.click();assert.equal(closed,before+1);navigate=true;const bad=tile.stops[q.id];delete tile.stops[q.id];nav.click();assert.equal(closed,before+1);assert.ok(elements.some(e=>e.textContent.includes('未启动导航')));tile.stops[q.id]=bad;
const validData={...data,account:{deposit:100,frozen:false}};assert.equal(dealerTransactionReadiness(validData,0,80).ready,true);assert.equal(dealerTransactionReadiness(validData,0,101).reason,'insufficient');assert.equal(dealerTransactionReadiness({...validData,account:{deposit:100,frozen:true}},0,80).ready,false);
console.log(JSON.stringify({actualOriginalV2CounterCount:rows.length,city0:good,missingCount:63-rows.length,roleChangeDenied:true,removedCounterDenied:true,approximateDenied:true,realDeliveryFinder:true,unavailableShowroomNotMislabelled:true,bankGatePreserved:true,formalWrites:0}));

});
