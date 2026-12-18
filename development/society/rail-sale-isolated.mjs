// Local-only paid rail checkout experiment. No production router imports this.
import {createHash} from 'node:crypto';

const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const goodNum=n=>Number.isSafeInteger(n)&&n>=0;
const atom=/^[A-Za-z0-9][A-Za-z0-9:_-]{0,63}$/;
const code=(name,status)=>({status,body:{code:name}});
const verifiedKey=(v)=>typeof v==='string'&&atom.test(v);
const equal=(a,b)=>a.line===b.line&&a.from===b.from&&a.to===b.to;
const keys=(o,allowed)=>o&&typeof o==='object'&&!Array.isArray(o)&&
 Object.keys(o).length===allowed.length&&allowed.every(k=>Object.hasOwn(o,k));
const digest=fields=>createHash('sha256').update(JSON.stringify(fields)).digest('hex');

// All three sellable inputs are supplied by the isolated authority, not the
// client. None of these records is a price/seat/departure on the live site.
function classify(row,connections,now){
 if(!row||!verifiedKey(row.id)||!verifiedKey(row.revision)||!verifiedKey(row.fareRule)||
    !goodNum(row.departMotion)||!goodNum(row.arriveMotion)||
    !Number.isSafeInteger(row.fare)||row.fare<=0||
    !goodNum(now)||now>=row.departMotion||
    !Array.isArray(row.seats)||!row.seats.length||row.seats.length>256||
    !row.seats.every(verifiedKey)||new Set(row.seats).size!==row.seats.length)return null;
 const line=connections.find(l=>l.mode==='高铁'&&l.name===row.line&&['G101','G102'].includes(l.name));
 if(!line||line.path.length!==2||row.from===row.to||
    !line.path.includes(row.from)||!line.path.includes(row.to)||
    row.arriveMotion-row.departMotion!==line.seconds*1000)return null;
 return row;
}
const qid=(row,principal)=>digest([principal.uid,principal.cid,principal.generation,
 row.id,row.revision,row.fareRule,row.line,row.from,row.to,row.departMotion,row.arriveMotion,row.fare,row.seats]);

export function createIsolatedRailSale({isolation,connections,authorize,clock,departure,db}){
 if(isolation!=='ephemeral-local-only'||db.prepare('PRAGMA database_list').all().some(r=>r.file))
  throw Error('never bind this adapter to production or a persistent file');
 const orders=db.prepare('SELECT * FROM rail_demo_orders WHERE uid=? AND cid=? AND generation=? AND departure=?');
 const keyed=db.prepare('SELECT * FROM rail_demo_orders WHERE uid=? AND request_key=?');
 const allSeats=db.prepare('SELECT seat FROM rail_demo_orders WHERE departure=?');
 const debit=db.prepare('UPDATE rail_demo_wallet SET coins=coins-? WHERE uid=? AND coins>=?');
 const insert=db.prepare('INSERT INTO rail_demo_orders VALUES (?,?,?,?,?,?,?,?,?,?,?,?)');
 const publicOrder=row=>({id:row.ticket,schedule:row.departure,line:row.line,from:row.origin,to:row.destination,
  seat:row.seat,fare:row.fare,currency:'联邦币',scope:'isolated-simulation'});
 const sameRole=(p,row)=>row.cid===p.cid&&row.generation===p.generation;
 function purchase(p,row,key,quote){
  db.exec('BEGIN IMMEDIATE');
  try{
   const replay=keyed.get(p.uid,key);
   if(replay){
    db.exec('COMMIT');
    if(!sameRole(p,replay)||replay.departure!==row.id||replay.quote!==quote)return code('request-key-conflict',409);
    return {status:200,body:{order:publicOrder(replay),replayed:true}};
   }
   const prior=orders.get(p.uid,p.cid,p.generation,row.id);
   if(prior){
    db.exec('COMMIT');return code('already-purchased',409);
   }
   const taken=new Set(allSeats.all(row.id).map(o=>o.seat));
   const seat=row.seats.find(x=>!taken.has(x));
   if(!seat){db.exec('ROLLBACK');return code('sold-out',409)}
   if(debit.run(row.fare,p.uid,row.fare).changes!==1){db.exec('ROLLBACK');return code('insufficient-demo-balance',409)}
   const ticket='sim-'+digest([row.id,p.uid,p.cid,p.generation]).slice(0,24);
   insert.run(p.uid,p.cid,p.generation,row.id,key,quote,ticket,seat,row.fare,row.line,row.from,row.to);
   const order=publicOrder(orders.get(p.uid,p.cid,p.generation,row.id));
   db.exec('COMMIT');
   return {status:201,body:{order}};
  }catch(e){db.exec('ROLLBACK');throw e}
 }
 return async function isolatedSale(request){
  const url=new URL(request.url);
  if(!['localhost','127.0.0.1','[::1]'].includes(url.hostname))return json({code:'local-only'},403);
  if(url.pathname!=='/api/world/rail-checkout'||url.search)return json({code:'not-found'},404);
  if(request.method!=='POST'||request.headers.get('content-type')!=='application/json')return json({code:'expected-json-post'},405);
  const p=await authorize(request);
  if(!verifiedKey(p?.uid)||!verifiedKey(p?.cid)||!goodNum(p?.generation)||p.generation<1)return json({code:'role-required'},401);
  const bytes=await request.text();if(bytes.length>1024)return json({code:'request-too-large'},413);
  let body;try{body=JSON.parse(bytes)}catch{return json({code:'invalid-json'},400)}
  const isQuote=body?.op==='quote', isPurchase=body?.op==='purchase';
  if(!(isQuote||isPurchase)||!keys(body,isQuote?['op','id','line','from','to']:['op','id','line','from','to','quote','key'])||
      !verifiedKey(body.id)||!verifiedKey(body.line)||typeof body.from!=='string'||typeof body.to!=='string'||
      isPurchase&&(!verifiedKey(body.key)||typeof body.quote!=='string'||!/^[a-f0-9]{64}$/.test(body.quote)))
   return json({code:'invalid-checkout-request'},400);
  if(isPurchase){
   const prior=keyed.get(p.uid,body.key);
   if(prior){
    if(!sameRole(p,prior)||prior.departure!==body.id||prior.quote!==body.quote||
       prior.line!==body.line||prior.origin!==body.from||prior.destination!==body.to)
     return json({code:'request-key-conflict'},409);
    return json({order:publicOrder(prior),replayed:true});
   }
  }
  const sample=clock();
  if(sample?.protocol!=='world63-dual-phase-v1'||sample.paused!==false||!goodNum(sample.motionMs))return json({code:'clock-unavailable'},409);
  const row=classify(departure(body.id),connections,sample.motionMs);
  if(!row||!equal(body,row))return json({code:'not-on-sale'},409);
  const quote=qid(row,p);
  if(isPurchase&&body.quote!==quote)return json({code:'quote-changed'},409);
  if(isQuote){
   const taken=new Set(allSeats.all(row.id).map(o=>o.seat));
   return json({quote,departure:row.id,line:row.line,from:row.from,to:row.to,departMotion:row.departMotion,
    arriveMotion:row.arriveMotion,fare:row.fare,currency:'联邦币',
    seatsRemaining:row.seats.filter(x=>!taken.has(x)).length,scope:'isolated-simulation'});
  }
  const result=purchase(p,row,body.key,quote);return json(result.body,result.status);
 };
}
