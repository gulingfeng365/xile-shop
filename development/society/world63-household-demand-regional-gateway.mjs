// Standalone, opt-in READ-ONLY household projection. Only a release owner's
// approved server resolver may supply the household grant, model snapshot,
// job quotes and bindings. No request can select a household, role, district,
// monetary amount, clock, owner or database. Never invokes a write service.
import {approvedHouseholdOwner} from './world63-household-demand-family.mjs';
import {openRegionalHouseholdDemand} from './world63-household-demand-regional.mjs';
export const regionalPath='/api/world/world63/pop-household-regional-pilot';
export const regionalScope='isolated-readonly-household-region-v1';
const paths=new Set([regionalPath,regionalPath+'/page',regionalPath+'/panel.js']);
const dedicated=['POP_HOUSEHOLD_REGIONAL_DB','POP_NATIONAL_DB','POP_CATALOG_STAFFING_DB','XILE_DB'];
const noCache={'Cache-Control':'private, no-store','Vary':'Cookie','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'};
const json=(value,status=200)=>Response.json(value,{status,headers:noCache});
const hidden=()=>json({ok:false,code:'unavailable'},404);
const failed=(status,code)=>json({ok:false,formal:false,code},status);
function bindings(env){
 const uid=env?.WORLD63_POP_HOUSEHOLD_REGIONAL_UID;
 if(env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'||env.SOCIETY!=='enabled'||
   env.WORLD63_POP_HOUSEHOLD_REGIONAL_ACTIVE!==regionalScope||
   typeof uid!=='string'||!uid||uid.length>160||uid!==uid.trim()||
   env.WORLD63_POP_NATIONAL_ACTIVE!=='isolated-national-pop-v1'||
   env.WORLD63_POP_NATIONAL_DEMAND_ACTIVE!=='isolated-readonly-catalog-projection-v1'||
   env.WORLD63_POP_NATIONAL_DEMAND_UID!==env.WORLD63_POP_NATIONAL_UID||
   env.WORLD63_POP_CATALOG_ACTIVE!=='isolated-nonplayer-v1')return null;
 const dbs=dedicated.map(k=>env[k]);
 if(dbs.some(db=>!db?.prepare)||new Set(dbs).size!==dbs.length||
   dedicated.slice(0,3).some(k=>Object.entries(env).some(([name,value])=>name!==k&&value===env[k])))return null;
 return {uid,householdDB:dbs[0],nationalDB:dbs[1],catalogDB:dbs[2]};
}
function mountRegionalProjection(root,path){
 if(!root)return;
 const doc=root.ownerDocument,element=(tag,value)=>{const n=doc.createElement(tag);n.textContent=value;return n};
 const status=element('p','请读取经过授权的合成地区需求。'),view=element('section',''),read=element('button','刷新地区需求');
 read.type='button';status.setAttribute('aria-live','polite');root.append(element('h1','家庭地区供需 · 只读独立试点'),
  element('p','人口、食品库存、住房报价和岗位需求仅来自各自核准的独立合成模型，不是正式就业、收入或消费。不会扣款、下单或改变人口。'),read,status,view);
 const number=x=>Number.isSafeInteger(x)&&x>=0?x.toLocaleString('zh-CN'):'未核实';
 const line=(parent,label,x)=>parent.append(element('p',label+'：'+number(x)));
 function render(q){
  view.replaceChildren();const summary=element('article','');summary.append(element('h2','全国模型 · 第 '+number(q.modelYear)+' 年'));
  line(summary,'居民总数',q.totals?.residents);line(summary,'模型家庭',q.totals?.modeledHouseholds);line(summary,'模型就业',q.totals?.modeledWorkers);
  line(summary,'未核准地区覆盖人口',q.totals?.unknown);line(summary,'扣款次数',q.charges);view.append(summary);
  for(const r of q.districts){
   const block=element('article','');block.append(element('h2','获准分区 · '+String(r.districtId)));
   line(block,'居民',r.residents);line(block,'货架实物',r.stock);line(block,'可分配供应',r.supplied);
   line(block,'建议核查补货缺口',r.restock);line(block,'空房报价',r.housing?.vacantOffers);line(block,'可负担租房报价',r.housing?.affordableOffers);
   line(block,'获准模拟岗位需求',r.jobs?.approvedModelDemand);line(block,'预计模拟匹配',r.jobs?.projectedPlacements);
   block.append(element('p','正式在岗人数：未确认；无自动支付。'));view.append(block);
  }
  if(q.cityComparison){const compare=element('article','');compare.append(element('h2','全国城市比较（不与分区相加）'));
   line(compare,'城市现有库存',q.cityComparison.total?.food?.stock);line(compare,'按同一预算可购库存',q.cityComparison.total?.food?.withinBudget);
   line(compare,'在售租赁单元',q.cityComparison.total?.housing?.vacantOffers);view.append(compare);}
 }
 let active=null,suspended=doc.hidden;
 const current=token=>token===active&&!suspended&&!doc.hidden;
 function suspend(){
  suspended=true;active?.abort();active=null;
  read.disabled=true;view.replaceChildren();status.textContent='已暂停，返回后请重新读取。';
 }
 function resume(){
  if(doc.hidden||!suspended)return;
  suspended=false;read.disabled=false;status.textContent='请重新读取经过授权的合成地区需求。';
 }
 doc.addEventListener('visibilitychange',()=>doc.hidden?suspend():resume());
 doc.defaultView.addEventListener('pagehide',suspend);
 doc.defaultView.addEventListener('pageshow',event=>{if(event.persisted)resume()});
 read.disabled=suspended;
 read.onclick=async()=>{
  if(active||suspended||doc.hidden)return;
  const token=active=new AbortController();
  read.disabled=true;view.replaceChildren();status.textContent='正在核对完整国模年、家庭授权与现有市场…';
  try{
   const response=await globalThis.fetch(path,{method:'GET',credentials:'same-origin',cache:'no-store',redirect:'error',
    signal:token.signal,headers:{'X-Xile-Map-Mode':'national-63'}});
   if(!current(token))return;
   if(!response.ok)throw Error('unavailable');
   const body=await response.json(),q=body.projection;
   if(!current(token))return;
   if(body.ok!==true||q?.formal!==false||q.synthetic!==true||q.projectionOnly!==true||q.charges!==0||
      q.orders!==0||q.populationWrites!==0||q.expectedWagesIncluded!==0||!Array.isArray(q.districts)||
      q.cities!==63||q.districtCount!==296||q.totals?.residents!==25000000)throw Error('unverified');
   render(q);status.textContent='已读取独立投影。口径与实际明细请勿重复累计。';
  }catch{
   if(!current(token))return;
   view.replaceChildren();status.textContent='当前地区需求不可核实；请检查授权、年末数据和报价版本后刷新。';
  }finally{
   if(active===token){active=null;read.disabled=suspended||doc.hidden}
  }
 };
}
export const regionalPanelJS='('+mountRegionalProjection.toString()+')(document.querySelector("#household-regional-root"),'+JSON.stringify(regionalPath)+');';
const regionalPage='<!doctype html><html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>家庭地区需求</title><style>body{font:16px system-ui;margin:auto;padding:1rem;max-width:720px;color:#193e32;background:#f6f4e9}article{background:white;padding:.75rem;margin:1rem 0;border-radius:.6rem}button{font:inherit;min-height:44px;padding:.5rem}p{overflow-wrap:anywhere}</style></head><body><main id="household-regional-root"></main><script src="'+regionalPath+'/panel.js"></script></body></html>';
export function createProtectedRegionalHousehold({enabled=false,authorize,resolve}={}){
 if(enabled!==true||typeof authorize!=='function'||typeof resolve!=='function')return async()=>hidden();
 return async(request,env)=>{
  const url=new URL(request.url),b=bindings(env);
  if(!b||url.protocol!=='https:'||!paths.has(url.pathname)||url.search||url.hash)return hidden();
  let uid;try{uid=await authorize(request,env)}catch{return hidden()}if(uid!==b.uid)return hidden();
  if(request.method!=='GET')return failed(405,'read-only');
  const site=request.headers.get('sec-fetch-site'),origin=request.headers.get('origin');
  if(origin!==null&&origin!==url.origin||site&&site!=='same-origin'&&!(site==='none'&&url.pathname!==regionalPath))return failed(403,'same-origin-only');
  if(url.pathname!==regionalPath){
   const html=url.pathname.endsWith('/page');
   return new Response(html?regionalPage:regionalPanelJS,{headers:{...noCache,'Content-Type':html?'text/html; charset=utf-8':'application/javascript; charset=utf-8',
    'Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}});
  }
  if(request.headers.get('X-Xile-Map-Mode')!=='national-63')return hidden();
  try{
   const input=await resolve(b);
   if(input?.context?.env?.XILE_DB!==b.householdDB||input?.nationalDB!==b.nationalDB||input?.catalogDB!==b.catalogDB)return hidden();
   const owner=await openRegionalHouseholdDemand(input,approvedHouseholdOwner),projection=await owner.observe();
   if(projection?.formal!==false||projection.synthetic!==true||projection.projectionOnly!==true||projection.charges!==0||
     projection.orders!==0||projection.populationWrites!==0||projection.expectedWagesIncluded!==0||projection.cities!==63||
     projection.districtCount!==296||projection.totals?.residents!==25000000)return hidden();
   // Revalidate session and actual bindings after the potentially slow read.
   const now=bindings(env);
   if(!now||now.uid!==uid||now.householdDB!==b.householdDB||now.nationalDB!==b.nationalDB||now.catalogDB!==b.catalogDB||
      await authorize(request,env)!==uid)return hidden();
   return json({ok:true,projection});
  }catch{return failed(409,'projection-not-confirmed')}
 };
}
