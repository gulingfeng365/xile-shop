// Opt-in loopback adapter. Never imported by a production router.
import {resolveIsolatedG102Supply} from './rail-sale-supply-isolated.mjs';

const path='/__rail_qa/g102-supply',tag='isolated-g102-quote-only';
const json=(value,code=200)=>Response.json(value,{status:code,headers:{'Cache-Control':'private, no-store'}});
export function createIsolatedG102StationRead({testScope,readSupply,checkout}){
 if(testScope!==tag)throw Error('local isolated mode required');
 return async request=>{
  const url=new URL(request.url);
  if(url.protocol!=='http:'||url.hostname!=='127.0.0.1')return json({},403);
  if(url.pathname!==path)return json({},404);
  if(!['GET','POST'].includes(request.method)||request.method==='POST'&&request.headers.get('Content-Type')!=='application/json')
   return json({},405);
  const from=url.searchParams.get('from');
  if(!from||url.searchParams.size!==1)return json({},400);
  // No source snapshot is not a timetable, inventory, or quote.
  let source;
  try{source=await readSupply(from)}catch{source=null}
  const resolved=resolveIsolatedG102Supply(source??undefined);
  const row=resolved.row;
  if(!row||row.from!==from){
   if(request.method==='POST')return json({code:'not-on-sale'},409);
   return json({kind:tag,state:'not-on-sale',reason:row?'schedule-unverified':resolved.reason});
  }
  if(request.method==='GET')return json({kind:tag,state:'available',departure:row.id,line:row.line,from:row.from,to:row.to,
   fare:row.fare,currency:'联邦币',seatsRegistered:row.seats.length});
  let body;
  try{body=await request.json()}catch{return json({},400)}
  if(!body||Object.keys(body).length!==2||body.op!=='quote'||body.id!==row.id)return json({code:'quote-only'},405);
  // The original quote code revalidates the independent authority after GET.
  return checkout(new Request(new URL('/api/world/rail-checkout',url),{
   method:'POST',headers:request.headers,
   body:JSON.stringify({op:'quote',id:row.id,line:row.line,from:row.from,to:row.to})
  }));
 };
}
