// Node: node splice-checkout.mjs path/to/worker.js > integrated.mjs
import {readFileSync} from 'node:fs';
let source=readFileSync(process.argv[2],'utf8');
function once(a,b){if(source.split(a).length!==2)throw Error('checkout source drift: '+a);source=source.replace(a,()=>b);}
const at=source.indexOf('// api/checkout.js');
const end=source.indexOf('// api/orders.js',at);
if(at<0||end<0)throw Error('checkout markers absent');
const head=source.slice(0,at), tail=source.slice(end);source=source.slice(at,end);
once('WHERE o.user_id=? AND o.request_id=?','WHERE o.user_id=? AND lower(o.request_id)=?');
once("  const requestId = typeof body?.requestId === 'string' ? body.requestId : '';",
"  const bankId=body?.bankId;\n  const partner=bankId==='wangxian'||bankId==='xueyang';\n  if (bankId!==undefined && (!['yuandan','wangxian','xueyang'].includes(bankId)||!['debit','credit'].includes(body?.payment))) return json({error:'银行付款方式无效。'},400);\n  const requestId = typeof body?.requestId === 'string' ? body.requestId.toLowerCase() : '';\n  if(partner&&!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(requestId))return json({error:'购物编号无效。'},400);");
once("  const existing = await db.prepare(orderReceipt).bind(current.user.id, requestId).first();",
"  const params={uid:current.user.id,bank:bankId,kind:body?.payment,requestId,lines,zone};\n  if(partner){\n    const replay=await partnerPaymentReplay(db,params);\n    if(replay)return json({...replay.body,user:current.user},replay.status);\n  }\n  const existing = await db.prepare(orderReceipt).bind(current.user.id, requestId).first();\n  if(partner&&existing)return json({error:'该请求编号已用于另一笔订单。'},409);");
once("  if(body.payment==='debit'){","  if(partner){\n    const result=await partnerCheckout(db,{...params,orderId,total,createdAt});\n    return json({...result.body,user:current.user},result.status);\n  }\n  if(body.payment==='debit'){");
process.stdout.write("import { partnerCheckout, partnerPaymentReplay } from './partner-payments.mjs';\n"+head+source+tail);
