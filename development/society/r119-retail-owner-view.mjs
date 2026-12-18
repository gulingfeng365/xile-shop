// Checkpoint only: deliberately not imported by the live site Worker.
// currentUser and selectGross are trusted server dependencies, not client data.
const windowMs=7*86400000;
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
 'X-Content-Type-Options':'nosniff','Vary':'Cookie'};
const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers});
const safeInt=n=>Number.isSafeInteger(n)&&n>=0;

export function createRetailGrossView({currentUser,selectGross,now=Date.now}){
 return async function retailGrossView(request,env){
  if(request.method!=='GET')return reply(405,{error:'method-not-allowed'});
  const params=new URL(request.url).searchParams;
  if(params.size!==1||params.get('view')!=='retail-gross')
   return reply(400,{error:'invalid-report-request'});
  const fetchSite=request.headers.get('Sec-Fetch-Site');
  const origin=request.headers.get('Origin');
  if((fetchSite&&fetchSite!=='same-origin')||(origin&&origin!==new URL(request.url).origin))
   return reply(403,{error:'same-origin-required'});
  const owner=env?.XILE_OWNER_UID;
  if(typeof owner!=='string'||!owner||!env.XILE_DB)
   return reply(503,{error:'report-unavailable'});
  try{
   const session=await currentUser(request,env);
   if(session?.error)return reply(503,{error:'report-unavailable'});
   if(!session?.user)return reply(401,{error:'sign-in-required'});
   if(session.user.id!==owner)return reply(403,{error:'owner-required'});
   const upper=now();
   if(!safeInt(upper)||upper<windowMs||upper>8.64e15)return reply(503,{error:'report-unavailable'});
   const from=new Date(upper-windowMs).toISOString(),until=new Date(upper).toISOString();
   const report=await selectGross(env.XILE_DB,{from_iso:from,until_iso:until});
   if(report?.status==='over-budget')return reply(422,{error:'report-over-budget'});
   if(report?.status!=='ok')return reply(503,{error:'report-unavailable'});
   const results=report.results;
   if(!Array.isArray(results)||results.length>1000)return reply(503,{error:'report-unavailable'});
   const seen=new Set(),rows=[];
   for(const data of results){
    const {sku,orders,quantity,evidenced_gross:gross}=data??{};
    if(typeof sku!=='string'||!/^[-A-Za-z0-9_]{1,96}$/.test(sku)||seen.has(sku)||
      ![orders,quantity,gross].every(safeInt)||orders===0||quantity<orders)
     return reply(503,{error:'report-unavailable'});
    seen.add(sku);rows.push({sku,orders,quantity,gross});
   }
   return reply(200,{coverage:'receipt-matched-checkout-gross',from,until,rows});
  }catch{return reply(503,{error:'report-unavailable'})}
 };
}
