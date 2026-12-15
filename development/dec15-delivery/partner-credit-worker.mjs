const banks=new Set(['wangxian','xueyang']);
const idRE=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const failure=e=>/partner-payment-(?:debit|credit|limit|card|wallet|debt|reserve)/.test(String(e?.message??e));
const denied=(error,status=409)=>({status,body:{error}});
const selectReceipt=(db,uid,key)=>db.prepare('SELECT bank_id,kind,amount,order_id,fingerprint,created_at FROM xile_partner_payment_receipts_v1 WHERE user_id=? AND request_id=?').bind(uid,key).first();
export async function partnerCreditState(db,uid,bank){
 if(!banks.has(bank))return denied('银行无效。',400);
 const row=await db.prepare('SELECT * FROM xile_partner_credit_state_v1 WHERE user_id=? AND bank_id=?').bind(uid,bank).first();
 if(!row)return {status:200,body:{bank,opened:false,card:null}};
 const history=await db.prepare("SELECT kind,amount,created_at AS createdAt FROM xile_partner_payment_receipts_v1 WHERE user_id=? AND bank_id=? AND kind IN ('credit','repay') ORDER BY created_at DESC LIMIT 30").bind(uid,bank).all();
 const available=Math.max(0,row.credit_limit-row.debt);
 return {status:200,body:{bank,opened:true,balance:row.balance,card:{active:row.active_at!==null,debt:row.debt,limit:row.credit_limit,available,canPurchase:row.active_at!==null&&row.reserve>0&&available>0,reviewedAt:row.active_at&&row.active_at>row.week?row.active_at:row.week,nextReview:new Date(Date.parse(row.week)+604800000).toISOString()},history:history.results??[]}};
}
export async function partnerCreditRepay(db,uid,bank,{amount,requestId}={}){
 if(!banks.has(bank)||!idRE.test(requestId??'')||!Number.isSafeInteger(amount)||amount<1||amount>100000000)return denied('还款请求无效。',400);
 const key=requestId.toLowerCase(),fp=JSON.stringify(['repay',bank,amount]),ts=new Date().toISOString();
 const check=async()=>{
  const r=await selectReceipt(db,uid,key);
  if(!r)return null;
  if(r.fingerprint!==fp||r.kind!=='repay')return denied('这个请求编号已用于另一笔交易。');
  const s=await partnerCreditState(db,uid,bank);return {status:200,body:{ok:true,...s.body,receipt:{amount:r.amount,createdAt:r.created_at}}};
 };
 const prior=await check();if(prior)return prior;
 try{await db.prepare(`INSERT INTO xile_partner_payment_receipts_v1(user_id,request_id,bank_id,kind,amount,order_id,fingerprint,created_at)
 SELECT ?,?,?,'repay',?,NULL,?,? WHERE NOT EXISTS(SELECT 1 FROM xile_partner_payment_receipts_v1 WHERE user_id=? AND request_id=?)`).bind(uid,key,bank,amount,fp,ts,uid,key).run();}
 catch(e){if(!failure(e))throw e;return denied('钱包余额不足、无欠款或超过应还金额。未发生扣款。');}
 return await check()??denied('未确认还款。');
}
export async function partnerPaymentReplay(db,{uid,bank,kind,requestId,lines,zone}){
 const r=await selectReceipt(db,uid,requestId.toLowerCase());if(!r)return null;
 const fp=JSON.stringify([bank,kind,zone,lines.map(l=>[l.id,l.quantity]).sort((a,b)=>a[0].localeCompare(b[0]))]);
 if(r.fingerprint!==fp||!r.order_id)return denied('这个请求编号已用于另一笔交易。');
 return {status:200,body:{order:{id:r.order_id,total:r.amount,createdAt:r.created_at,payment:r.kind,bankId:r.bank_id},duplicate:true}};
}
export async function partnerCheckout(db,{uid,bank,kind,requestId,orderId,total,createdAt,lines,zone}){
 if(!banks.has(bank)||!['debit','credit'].includes(kind)||!idRE.test(requestId??''))return denied('银行付款方式无效。',400);
 const key=requestId.toLowerCase();
 const fp=JSON.stringify([bank,kind,zone,lines.map(l=>[l.id,l.quantity]).sort((a,b)=>a[0].localeCompare(b[0]))]);
 const confirmed=async(fresh=false)=>{
  const e=await selectReceipt(db,uid,key);
  if(!e)return null;
  if(e.fingerprint!==fp||!e.order_id)return denied('这个请求编号已用于另一笔交易。');
  return {status:fresh?201:200,body:{order:{id:e.order_id,total:e.amount,createdAt:e.created_at,payment:e.kind,bankId:e.bank_id},duplicate:!fresh}};
 };
 const before=await confirmed();if(before)return before;
 try{const first=await db.batch([
  db.prepare(`INSERT INTO xile_partner_payment_receipts_v1(user_id,request_id,bank_id,kind,amount,order_id,fingerprint,created_at)
  SELECT ?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM orders WHERE user_id=? AND lower(request_id)=?)
    AND NOT EXISTS(SELECT 1 FROM xile_partner_payment_receipts_v1 WHERE user_id=? AND request_id=?)`)
  .bind(uid,key,bank,kind,total,orderId,fp,createdAt,uid,key,uid,key),
  db.prepare('INSERT INTO orders (id,user_id,request_id,total,created_at) SELECT ?,?,?,?,? WHERE changes()=1').bind(orderId,uid,key,total,createdAt),
  ...lines.map(item=>db.prepare(`INSERT INTO order_items (id,order_id,product_id,product_name,unit_price,quantity,subtotal)
   SELECT ?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM orders WHERE id=? AND user_id=?)`).bind(crypto.randomUUID(),orderId,item.id,item.name,item.price,item.quantity,item.subtotal,orderId,uid))
 ]);return await confirmed(first[0]?.meta?.changes===1)??denied('该请求编号已用于另一笔订单。');}
 catch(e){if(!failure(e))throw e;return denied(kind==='debit'?'银行卡不可用或存款不足。未扣款。':'信用卡不可用、额度不足或本行暂缺授信资金。未扣款。');}
}

const creditHost='https://xn--fjqs1p.shop';
const creditReply=(body,status)=>Response.json(body,{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'private,no-store',vary:'Cookie, Origin','x-content-type-options':'nosniff','x-xile-partner-credit':'ledger-v1'}});
const digest=async token=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))),b=>b.toString(16).padStart(2,'0')).join('');
async function parseCredit(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')??''))return null;
 const reader=req.body?.getReader();if(!reader)return null;const bytes=new Uint8Array(512);let pos=0;
 try{for(;;){const {value,done}=await reader.read();if(done)break;if(pos+value.length>bytes.length){reader.cancel().catch(()=>{});return null;}bytes.set(value,pos);pos+=value.length;}
  const v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,pos)));return v&&Object.keys(v).sort().join(',')==='amount,requestId'?v:null;
 }catch{return null;}finally{reader.releaseLock();}
}
export default {async fetch(req,env){
 const u=new URL(req.url),m=/^\/bank\/(wangxian|xueyang)\/credit-state$/.exec(u.pathname);
 if(u.origin!==creditHost||!m||u.search)return creditReply({error:'找不到信用卡服务。'},404);
 if(!['GET','POST'].includes(req.method))return creditReply({error:'请求方式无效。'},405);
 if(['cross-site','same-site'].includes(req.headers.get('Sec-Fetch-Site'))||(req.method==='POST'&&req.headers.get('Origin')!==creditHost))return creditReply({error:'请求来源无效。'},403);
 try{
   const c=(req.headers.get('cookie')??'').split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-xile_session='));
   if(c.length!==1||!/^__Host-xile_session=[A-Za-z0-9_-]{43}$/.test(c[0]))return creditReply({error:'请先登录。'},401);
   const d=env.ACCOUNTS.withSession?env.ACCOUNTS.withSession('first-primary'):env.ACCOUNTS;
   const a=await d.prepare("SELECT s.user_id AS id FROM sessions s JOIN users u ON u.id=s.user_id WHERE token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')").bind(await digest(c[0].slice('__Host-xile_session='.length))).first();
   if(!a)return creditReply({error:'请先登录。'},401);
   const bank=m[1],b=req.method==='POST'?await parseCredit(req):null;if(req.method==='POST'&&!b)return creditReply({error:'请输入有效的还款金额。'},400);
   const op=req.method==='POST'?await partnerCreditRepay(d,a.id,bank,b):await partnerCreditState(d,a.id,bank);
   if(op.status!==200)return creditReply(op.body,op.status);
   const reserve=await d.prepare('SELECT available FROM xile_partner_credit_reserve_v1 WHERE bank_id=?').bind(bank).first();
   return creditReply({ok:true,...op.body,funded:Number.isSafeInteger(reserve?.available)&&reserve.available>0},200);
 }catch{return creditReply({error:'尚未核实信用卡状态，请稍后重试。'},503);}
}};
