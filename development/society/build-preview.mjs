// This room belongs only to the local preview. All trial sessions share it.
import {catalog,generate,validate,delta,restore} from '../../site/city2d-build-model.js';
import {hash,processWorld,sample} from './worker.mjs';

const unit='home:1:101';
const reply=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
class Invalid extends Error{
 constructor(status,message){super(message);this.status=status}
}
function price(db,actor,before,after){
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

function transact(db,token,input,digest,now){
 db.exec('BEGIN IMMEDIATE');
 try{
  const actor=db.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?')
   .get(token,new Date().toISOString())?.user_id;
  if(!actor)throw new Invalid(401,'请重新进入试玩');
  db.exec('CREATE TABLE IF NOT EXISTS trial_build(unit TEXT PRIMARY KEY, revision INTEGER, diff TEXT)');
  db.exec('CREATE TABLE IF NOT EXISTS trial_assets(id TEXT PRIMARY KEY, actor TEXT, sold INTEGER)');
  const row=db.prepare('SELECT * FROM trial_build WHERE unit=?').get(unit);
  let revision=row?.revision??0,plan=row?restore(unit,JSON.parse(row.diff)):generate(unit);
  if(input){
   const request='build:'+input.eventId;
   const receipt=db.prepare('SELECT command FROM society_receipts WHERE actor=? AND request_id=?').get(actor,request);
   if(receipt){
    if(receipt.command!==digest)throw new Invalid(409,'请求编号已被使用');
   }else{
    if(input.revision!==revision)throw new Invalid(409,'装修已更新，请刷新后再试');
    const cost=price(db,actor,plan,input.plan);
    const diff=delta(unit,input.plan);
    plan=restore(unit,diff);
    const version=db.prepare('SELECT version+1 AS next FROM society_world WHERE singleton=1').get().next;
    // Reuse society_guard and society_post for frozen accounts, funds and ledger.
    db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(actor,request,digest,-cost,version,now);
    db.prepare('UPDATE society_world SET version=? WHERE singleton=1').run(version);
    db.prepare('INSERT OR REPLACE INTO trial_build VALUES(?,?,?)').run(unit,++revision,JSON.stringify(diff))
   }
  }
  const balance=db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(actor)?.deposit;
  if(balance==null)throw new Invalid(403,'请先开户');
  const owned=db.prepare('SELECT id FROM trial_assets WHERE actor=? AND sold=0').all(actor).map(row=>row.id);
  db.exec('COMMIT');
  return reply({unit,plan,revision,balance,owned})
 }catch(e){db.exec('ROLLBACK');throw e}
}

export async function buildRequest(req,env){
 try{
  if(env.SOCIETY!=='sandbox'||!env.db)throw new Invalid(404,'仅限隔离试玩');
  const post=req.method==='POST';
  if(!post&&req.method!=='GET')throw new Invalid(405,'请求方法无效');
  const origin=req.headers.get('origin'),site=req.headers.get('sec-fetch-site');
  if(((origin||post)&&origin!==new URL(req.url).origin)||(site&&site!=='same-origin'))
   throw new Invalid(403,'请求来源无效');
  const cookie=req.headers.get('cookie')?.match(/(?:^|;\s*)trial_id=([^;]+)/)?.[1];
  if(!cookie)throw new Invalid(401,'请重新进入试玩');
  const token=await hash(cookie);
  if(!post)return transact(env.db,token);
  if(req.headers.get('content-type')?.split(';')[0]!=='application/json')throw new Invalid(415,'需要 JSON');
  const raw=await req.text();
  if(raw.length>65536)throw new Invalid(413,'装修数据过大');
  const input=JSON.parse(raw);
  if(typeof input?.eventId!=='string'||!/^[-a-zA-Z0-9_:]{1,100}$/.test(input.eventId)
    ||!Number.isSafeInteger(input.revision)||input.revision<0)throw new Invalid(400,'请求编号或版本无效');
  const reason=validate(input.plan);
  if(reason)throw new Invalid(400,reason);
  if(!env.db.prepare('SELECT 1 FROM society_world').get()){
   transact(env.db,token);
   await processWorld(env)
  }
  const {now}=await sample(env);
  return transact(env.db,token,input,await hash(raw),now)
 }catch(e){
  if(e instanceof Invalid)return reply({error:e.message},e.status);
  if(e instanceof SyntaxError)return reply({error:'装修数据格式无效'},400);
  if(e.message.includes('society_bank'))return reply({error:'请检查冻结状态和存款余额'},403);
  return reply({error:'装修暂不可用'},500)
 }
}
