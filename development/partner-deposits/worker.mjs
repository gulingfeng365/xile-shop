const HOST='https://xn--fjqs1p.shop', PATH='/api/world/partner-deposits';
const BANKS=['wangxian','xueyang'], UUID=/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
const out=(v,n=200)=>Response.json(v,{status:n,headers:{'cache-control':'private, no-store',vary:'Cookie, Origin','x-content-type-options':'nosniff'}});
const fail=(code,error,n)=>out({ok:false,code,error},n);
const hash=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t))),b=>b.toString(16).padStart(2,'0')).join('');
const get=(db,uid,id)=>db.prepare('SELECT bank_id AS bankId,action,amount,created_at AS createdAt FROM xile_partner_deposit_ops_v1 WHERE owner=? AND request_id=?').bind(uid,id).first();
const session="SELECT s.user_id AS id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')";
async function getView(db,uid){
 const rows=await db.prepare(`SELECT a.bank_id AS bankId,COALESCE(b.balance,0) AS balance
 FROM xile_partner_game_bank_opening_v1 a LEFT JOIN xile_partner_deposit_balances_v1 b ON b.owner=a.user_id AND b.bank_id=a.bank_id WHERE a.user_id=?`).bind(uid).all();
 const balances=new Map(rows.results.map(x=>[x.bankId,x.balance]));
 return BANKS.map(bankId=>({bankId,opened:balances.has(bankId),balance:balances.get(bankId)??0,available:balances.has(bankId),demandInterestBp:0}));
}
const wallet=async(db,uid)=>(await db.prepare('SELECT balance FROM users WHERE id=?').bind(uid).first())?.balance??null;
async function body(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')??''))return null;
 const r=req.body?.getReader();if(!r)return null;
 const bs=new Uint8Array(768);let n=0;
 try{for(;;){const x=await r.read();if(x.done)break;if(n+x.value.length>bs.length){r.cancel().catch(()=>{});return null;}bs.set(x.value,n);n+=x.value.length;}
 const x=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bs.subarray(0,n)));
 return x&&Object.keys(x).sort().join(',')==='action,amount,bankId,requestId'&&['deposit','withdraw'].includes(x.action)&&BANKS.includes(x.bankId)
 &&Number.isSafeInteger(x.amount)&&x.amount>=1&&x.amount<=100000000&&typeof x.requestId==='string'&&UUID.test(x.requestId)?x:null;
 }catch{return null;}finally{r.releaseLock();}
}
export default {async fetch(req,env){
 const u=new URL(req.url);if(u.origin!==HOST||u.pathname!==PATH||u.search)return new Response(null,{status:404});
 if(!['GET','POST'].includes(req.method))return new Response(null,{status:405,headers:{allow:'GET, POST'}});
 if((req.method==='POST'&&req.headers.get('Origin')!==HOST)||['cross-site','same-site'].includes(req.headers.get('Sec-Fetch-Site')))return fail('ORIGIN_DENIED','请求来源无效。',403);
 const cookies=(req.headers.get('Cookie')??'').split(';').map(v=>v.trim()).filter(v=>v.startsWith('__Host-xile_session='));
 if(cookies.length!==1||!/^__Host-xile_session=[\w-]{43}$/.test(cookies[0]))return fail('LOGIN_REQUIRED','请先登录。',401);
 try{
  const db=env.ACCOUNTS?.withSession?env.ACCOUNTS.withSession('first-primary'):env.ACCOUNTS;
  const token=await hash(cookies[0].slice('__Host-xile_session='.length));const a=await db.prepare(session).bind(token).first();
  if(!a)return fail('LOGIN_REQUIRED','请先登录。',401);
  if(req.method==='GET')return out({ok:true,wallet:await wallet(db,a.id),banks:await getView(db,a.id)});
  const x=await body(req);if(!x)return fail('INVALID_REQUEST','请选择银行并填写正整数金额。',400);
  const id=x.requestId.toLowerCase();let receipt=await get(db,a.id,id),replayed=!!receipt;
  if(!receipt){
   try{await db.prepare(`INSERT INTO xile_partner_deposit_ops_v1(owner,request_id,bank_id,action,amount,created_at)
    SELECT s.user_id,?,?,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM sessions s
    WHERE s.user_id=? AND s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now')
    AND NOT EXISTS(SELECT 1 FROM xile_partner_deposit_ops_v1 op WHERE op.owner=s.user_id AND op.request_id=?)`)
    .bind(id,x.bankId,x.action,x.amount,a.id,token,id).run();
   }catch(e){if(!String(e?.message).includes('deposit unavailable'))throw e;}
   receipt=await get(db,a.id,id);
  }
  if(!receipt)return fail('TRANSFER_UNAVAILABLE','未转账。请确认账户已开立且余额足够。',409);
  if(receipt.bankId!==x.bankId||receipt.action!==x.action||receipt.amount!==x.amount)return fail('REQUEST_CONFLICT','这笔请求编号已用于另一项操作。',409);
  return out({ok:true,requestId:id,receipt,replayed,wallet:await wallet(db,a.id),banks:await getView(db,a.id)});
 }catch{return fail('TRANSFER_UNCONFIRMED','暂未核实结果，请使用同一请求编号重试。',503);}
}};
