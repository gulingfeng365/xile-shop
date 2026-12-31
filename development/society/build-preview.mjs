import {homeAccessError} from '../../site/city2d-build-access.js';
// The two local preview homes are shared by trial sessions.
import {siteCommand,readSite,SiteError,suiteUnit,readSuite,suiteDelta,restoreSuite} from './build-site.mjs';
import {restore} from '../../site/city2d-build-migrate.js';
import {catalog,validate,delta} from '../../site/city2d-build-model.js';
import {hash,processWorld,sample} from './worker.mjs';

const primary='home:1:101',second='home:1:102';
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
class Invalid extends Error{
 constructor(status,message){super(message);this.status=status}
}
function price(db,unit,actor,before,after){
 const owned=new Map(before.items.map(item=>[item.id,item.kind]));
 const seen=new Set();
 let amount=0;
 for(const {id,kind} of after.items){
  if(seen.has(id)||!Object.hasOwn(catalog,kind))throw new Invalid(400,'家具资料错误');
  seen.add(id);
  if(owned.has(id)){
   if(owned.get(id)!==kind)throw new Invalid(400,'不能更换家具品类');
   owned.delete(id)
  }else{
   if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id))
    throw new Invalid(400,'新家具编号无效');
   if(db.prepare('SELECT 1 FROM trial_assets WHERE id=?').get(id))throw new Invalid(409,'家具编号已使用');
   db.prepare('INSERT INTO trial_assets VALUES(?,?,0)').run(id,actor);
   if(unit!==primary)db.prepare('INSERT INTO trial_asset_units VALUES(?,?)').run(id,unit);
   amount+=catalog[kind].price
  }
 }
 if(owned.size&&amount)throw new Invalid(400,'购买与出售请分别保存');
 for(const item of before.items){
  if(!owned.has(item.id))continue;
  if(!item.stored||!db.prepare('UPDATE trial_assets SET sold=1 WHERE actor=? AND id=? AND sold=0').run(actor,item.id).changes)
   throw new Invalid(403,'仅可出售本人已购买并收纳的家具');
  amount-=Math.floor(catalog[item.kind].price/2)
 }
 return amount
}

function transact(db,token,input,digest,now,site,unit,since){
 db.exec('BEGIN IMMEDIATE');
 try{
  const actor=db.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?')
   .get(token,new Date().toISOString())?.user_id;
  if(!actor)throw new Invalid(401,'请重新进入试玩');
  if(site!==null&&site!==undefined){
   const result=input?siteCommand(db,actor,input,digest,now):readSite(db,actor,site);
   db.exec('COMMIT');return reply(result)
  }
  db.exec('CREATE TABLE IF NOT EXISTS trial_build(unit TEXT PRIMARY KEY, revision INTEGER, diff TEXT)');
  db.exec('CREATE TABLE IF NOT EXISTS trial_assets(id TEXT PRIMARY KEY, actor TEXT, sold INTEGER)');
  // Existing and default-unit purchases have no mapping. Keep sold IDs reserved globally.
  db.exec('CREATE TABLE IF NOT EXISTS trial_asset_units(id TEXT PRIMARY KEY REFERENCES trial_assets(id),unit TEXT NOT NULL)');
  db.exec('CREATE INDEX IF NOT EXISTS trial_asset_by_unit ON trial_asset_units(unit)');
  const suite=suiteUnit.test(unit)?readSuite(db,actor,unit):null;
  const canEdit=suite?.canEdit??true;
  if(input&&!canEdit)throw new Invalid(403,'仅试建者可装修');
  const row=db.prepare('SELECT * FROM trial_build WHERE unit=?').get(unit);
  const assets=()=>unit===primary
   ?db.prepare('SELECT id,actor,sold FROM trial_assets LEFT JOIN trial_asset_units USING(id) WHERE unit IS NULL').all()
   :db.prepare('SELECT id,actor,sold FROM trial_asset_units JOIN trial_assets USING(id) WHERE unit=?').all(unit);
  let revision=row?.revision??suite?.revision??0;
  if(!input&&since===String(revision)){
   db.exec('COMMIT');
   return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}})
  }
  const decode=diff=>suite?restoreSuite(suite.blueprint,suite.index,diff,assets()):restore(unit,diff,assets());
  let plan=decode(row?JSON.parse(row.diff):null);
  if(input){
   const request='build:'+input.eventId;
   const receipt=db.prepare('SELECT command FROM society_receipts WHERE actor=? AND request_id=?').get(actor,request);
   if(receipt){
    if(receipt.command!==digest)throw new Invalid(409,'请求编号已被使用');
   }else{
    if(input.revision!==revision)throw new Invalid(409,'装修已更新，请刷新后再试');
    const diff=suite?suiteDelta(suite.blueprint,suite.index,input.plan):delta(unit,input.plan);
    const cost=price(db,unit,actor,plan,input.plan);
    plan=decode(diff);
    const version=db.prepare('SELECT version+1 AS next FROM society_world WHERE singleton=1').get().next;
    // Reuse society_guard and society_post for frozen accounts, funds and ledger.
    db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(actor,request,digest,-cost,version,now);
    db.prepare('UPDATE society_world SET version=? WHERE singleton=1').run(version);
    db.prepare('INSERT OR REPLACE INTO trial_build VALUES(?,?,?)').run(unit,++revision,JSON.stringify(diff))
   }
  }
  const balance=db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(actor)?.deposit;
  if(balance==null)throw new Invalid(403,'请先开户');
  const owned=assets().filter(a=>a.actor===actor&&!a.sold).map(row=>row.id);
  db.exec('COMMIT');
  return reply({unit,plan,revision,balance,owned,canEdit,shellRevision:suite?.revision})
 }catch(e){db.exec('ROLLBACK');throw e}
}

export async function buildRequest(req,env){
 try{
  if(env.SOCIETY!=='sandbox'||!env.db)throw new Invalid(404,'仅限隔离试玩');
  const post=req.method==='POST';
  if(!post&&req.method!=='GET')throw new Invalid(405,'请求方法无效');
  const origin=req.headers.get('origin'),fetchSite=req.headers.get('sec-fetch-site');
  if(((origin||post)&&origin!==new URL(req.url).origin)||(fetchSite&&fetchSite!=='same-origin'))
   throw new Invalid(403,'请求来源无效');
  const cookie=req.headers.get('cookie')?.match(/(?:^|;\s*)trial_id=([^;]+)/)?.[1];
  if(!cookie)throw new Invalid(401,'请重新进入试玩');
  const token=await hash(cookie);
  const params=new URL(req.url).searchParams,site=params.get('site');
  const unit=params.get('unit')??primary;
  if(params.getAll('site').length>1||(![primary,second].includes(unit)&&!suiteUnit.test(unit))||params.getAll('unit').length>1||(site!==null&&params.has('unit')))
   throw new Invalid(400,'住宅编号无效');
  if(!post)return transact(env.db,token,null,null,null,site,unit,params.get('since'));
  if(req.headers.get('content-type')?.split(';')[0]!=='application/json')throw new Invalid(415,'需要 JSON');
  const raw=await req.text();
  if(raw.length>65536)throw new Invalid(413,'装修数据过大');
  const input=JSON.parse(raw);
  if(typeof input?.eventId!=='string'||!/^[-a-zA-Z0-9_:]{1,100}$/.test(input.eventId)
    ||!Number.isSafeInteger(input.revision)||input.revision<0)throw new Invalid(400,'请求编号或版本无效');
  if(site!==null&&site!==input.id)throw new Invalid(400,'地块编号不匹配');
  if(site===null&&Object.hasOwn(input,'unit')&&input.unit!==unit)throw new Invalid(400,'住宅编号不匹配');
  const reason=site===null&&!suiteUnit.test(unit)&&(validate(input.plan)||homeAccessError(input.plan));
  if(reason)throw new Invalid(400,reason);
  if(!env.db.prepare('SELECT 1 FROM society_world').get()){
   transact(env.db,token,null,null,null,null,unit);
   await processWorld(env)
  }
  const {now,paused}=await sample(env);
  if(paused)throw new Invalid(409,'世界时钟已暂停');
  // Preserve old single-home receipts while binding all other requests to their unit.
  const digest=await hash(unit===primary?raw:unit+'\n'+raw);
  return transact(env.db,token,input,digest,now,site,unit)
 }catch(e){
  if(e instanceof Invalid||e instanceof SiteError)return reply({error:e.message},e.status);
  if(e instanceof SyntaxError)return reply({error:'装修数据格式无效'},400);
  if(e.message.includes('society_bank'))return reply({error:'请检查冻结状态和存款余额'},403);
  return reply({error:'装修暂不可用'},500)
 }
}
