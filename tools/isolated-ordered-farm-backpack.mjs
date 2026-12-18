// Detached game preview only; never imported by the production map.
import {inOutdoorFarmTrial,outdoorFarmTrial} from '../site/city2d-farm-sites.js';
import {farmTrialConfig} from '../development/society/farm-trial.mjs';
import {hash,readClock} from '../development/society/worker.mjs';
import {orderedSeedFixture,seedFixtureOrigin,seedFixtureSku} from './isolated-ordered-farm-seed.mjs';

const route='/api/world/society/farm-backpack';
const soc='/api/world/society';
const safe=n=>Number.isSafeInteger(n)&&n>=0;
const field=outdoorFarmTrial.id;
function detached(env){
 return env?.SOCIETY==='sandbox'&&env.SOCIETY_FARM==='isolated'&&env.SEED_ORDER_FIXTURE==='memory-v1';
}

export function orderedFarmBackpack(env,worker){
 if(!detached(env))throw Error('detached farm backpack required');
 const send=orderedSeedFixture(env,worker),db=env.XILE_DB;
 const reject=(status,state)=>Response.json({state},{status});
 const at=(url,req,body)=>new Request(seedFixtureOrigin+url,{headers:req.headers,signal:req.signal,
  ...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 return async req=>{
  const url=new URL(req.url);
  if(url.origin!==seedFixtureOrigin||url.pathname!==route||url.search||!['GET','POST'].includes(req.method))
   return reject(404,'fixture-only');
  const token=req.headers.get('cookie')?.split(/; */).find(s=>s.startsWith('trial_id='))?.slice(9);
  const actor=token&&(await db.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?')
   .bind(await hash(token),new Date().toISOString()).first())?.user_id;
  if(!actor)return reject(401,'trial-session-required');
  const p=await db.prepare('SELECT room,x,y,vehicle FROM society_presence WHERE actor=? AND seen>?')
   .bind(actor,Date.now()-5000).first();
  if(!inOutdoorFarmTrial(p))return reject(409,'not-at-plot');
  const res=await send(at(soc,req));
  if(!res.ok)return reject(409,'crop-unverified');
  const {now,paused,farmTrial,preview}=await res.json(),plot=farmTrial?.plot;
  if(preview!==true||farmTrial?.plotSite!==field||!safe(now)||typeof paused!=='boolean'||!safe(plot?.startedAt)||
     !safe(plot?.readyAt)||plot.readyAt-plot.startedAt!==farmTrialConfig.cropMs||now<plot.startedAt)
   return reject(409,'crop-unverified');
  // Require the original accepted zero-delta sow receipt, the same consumed
  // order, and the actual paid checkout from this detached actor and SKU.
  const proof=await db.prepare(`SELECT 1 verified FROM fixture_farm_seed_use u
   JOIN society_receipts r ON r.actor=u.actor AND r.request_id=u.request_id AND r.delta=0
   JOIN orders o ON o.id=u.order_id AND o.user_id=u.actor
   JOIN order_items i ON i.order_id=o.id AND i.product_id=? AND i.quantity=1
   JOIN wallet_ledger w ON w.user_id=u.actor AND w.reference_id=o.id AND w.kind='purchase' AND w.amount=-o.total
   WHERE u.actor=? AND u.site=? AND u.verified=1 AND r.world_ms=?
    AND o.total=? AND i.unit_price=o.total AND i.subtotal=o.total
    AND (SELECT COUNT(*) FROM order_items WHERE order_id=o.id)=1
    AND json_extract(CASE WHEN json_valid(r.command) THEN r.command ELSE '{}' END,'$.type')='farmTrial'
    AND json_extract(CASE WHEN json_valid(r.command) THEN r.command ELSE '{}' END,'$.op')='sow'
    AND json_extract(CASE WHEN json_valid(r.command) THEN r.command ELSE '{}' END,'$.site')=?
   LIMIT 1`).bind(seedFixtureSku.id,actor,field,plot.startedAt,seedFixtureSku.price,field).first();
  if(!proof)return reject(409,'crop-unverified');
  // A paused projection reports the persisted simulation head. Read the
  // held authoritative clock to avoid visually rolling the crop back.
  let observed=now;
  if(paused){
   let hold;try{hold=await readClock(env)}catch{return reject(409,'crop-unverified')}
   if(!hold.paused||hold.worldMs<now)return reject(409,'crop-unverified');
   observed=hold.worldMs;
  }
  const state=paused?'paused':now<plot.readyAt?'growing':'ripe';
  if(req.method==='GET')return Response.json({state,site:field,startedAt:plot.startedAt,
   percent:Math.min(100,Math.floor((observed-plot.startedAt)*100/farmTrialConfig.cropMs))});
  if(state!=='ripe')return reject(409,state);
  let body;try{body=await req.json()}catch{return reject(400,'invalid-harvest')}
  if(body?.site!==field||body?.startedAt!==plot.startedAt||typeof body.request!=='string'||
     !/^[-a-zA-Z0-9]{8,64}$/.test(body.request))return reject(409,'crop-unverified');
  const harvest=await send(at(soc,req,{type:'farmTrial',op:'harvest',site:field,
   plotStartedAt:plot.startedAt,request:body.request}));
  if(!harvest.ok)return reject(409,'harvest-refused');
  const result=await harvest.json();
  if(!result.me||result.farmTrial?.plot!==null)return reject(409,'harvest-refused');
  return Response.json({state:'harvested'});
 };
}

export const orderedFarmBackpackPath=route;

// Mount onto the original preview user's #pocket / #inventory. A caller must
// explicitly supply a detached transport, and the official map is never wired.
export function mountOrderedFarmBackpack(document,{request,origin,official=true,newId=()=>crypto.randomUUID()}={}){
 if(official!==false||origin!==seedFixtureOrigin||typeof request!=='function')return false;
 const open=document.getElementById('pocket'),bag=document.getElementById('inventory');
 if(!open||!bag)return false;
 const panel=document.createElement('section');
 panel.hidden=true;panel.dataset.orderedFarmBackpack='';bag.append(panel);
 let serial=0;
 const node=(tag,label)=>{const e=document.createElement(tag);e.textContent=label;return e};
 const render=async (body=null)=>{
  const ticket=++serial;panel.hidden=false;
  panel.replaceChildren(node('p','读取室外示范田…'));
  let data;
  try{data=await (await request(route,body)).json()}catch{data=null}
  if(ticket!==serial||!bag.open)return;
  const value=data?.state;
  const progress=Number.isInteger(data?.percent)&&data.percent>=0&&data.percent<=100;
  const exact=data?.site===field&&safe(data?.startedAt)&&progress;
  const label=value==='harvested'?'已收获，小麦已放进背包。':
   value==='not-at-plot'?'请徒步回到原示范田。':
   exact&&value==='growing'?'小麦生长进度：'+data.percent+'%。':
   exact&&value==='paused'?'世界时钟已暂停。小麦生长进度：'+data.percent+'%。':
   exact&&value==='ripe'&&data.percent===100?'该地块的小麦已成熟。':'未能确认这块示范田的作物。';
  panel.replaceChildren(node('p',label));
  if(value!=='ripe'||!exact||data.percent!==100)return;
  const harvest=node('button','收获室外小麦');harvest.type='button';
  harvest.onclick=()=>{
   if(!bag.open||ticket!==serial||harvest.disabled)return;
   harvest.disabled=true;
   return render({site:field,startedAt:data.startedAt,request:newId()});
  };
  panel.append(harvest)
 };
 open.addEventListener('click',()=>{if(bag.open)return render()});
 bag.addEventListener('close',()=>{++serial;panel.hidden=true;panel.replaceChildren()});
 return true;
}
