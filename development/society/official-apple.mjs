import official from '../../site/_worker.js';

const send=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie'}});
const validRequest=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const appleAvailable=env=>env.SOCIETY==='sandbox'&&env.SOCIETY_OFFICIAL_BACKPACK==='isolated'&&env.SOCIETY_OFFICIAL_APPLE==='isolated';
export async function useOfficialApple(req,env,clock){
 if(!appleAvailable(env))return send({},404);
 if(req.method!=='POST')return send({},405);
 const url=new URL(req.url),origin=req.headers.get('origin');
 if(origin!==url.origin||req.headers.get('content-type')!=='application/json')return send({error:'请求来源无效。'},403);
 const cookie=req.headers.get('cookie')?.split(/; */).find(value=>value.startsWith('__Host-xile_session='));
 if(!cookie)return send({error:'请先登录官网账号。',code:'authentication_required'},401);
 if(!req.body)return send({},400);
 // The map supplies only an opaque operation ID. Product and quantity are set on the server.
 const input=req.body.getReader();
 let size=0,json='',requestId;
 const decoder=new TextDecoder();
 try{
  while(true){
   const {done,value}=await input.read();
   if(done)break;
   size+=value.byteLength;
   if(size>128){void input.cancel().catch(()=>{});return send({},413)}
   json+=decoder.decode(value,{stream:true});
  }
  const parsed=JSON.parse(json+decoder.decode());
  if(!parsed||Object.keys(parsed).join(',')!=='requestId'||!validRequest.test(parsed.requestId)||typeof parsed.requestId!=='string')return send({},400);
  requestId=parsed.requestId;
 }catch{return send({},400)}
 finally{input.releaseLock()}
 try{
  if((await clock(env)).paused)return send({error:'世界时钟已暂停',code:'world_paused'},409);
  const destination=new Request(new URL('/api/nutrition',origin),{
   method:'POST',headers:{origin,cookie,'content-type':'application/json'},
   body:JSON.stringify({productId:'red-fuji-apples',quantity:1,requestId})
  });
  // Call the unchanged official authority in-process. Never fall back to a live or external origin.
  const result=await official.fetch(destination,{XILE_DB:env.XILE_DB,ASSETS:{fetch:()=>send({},503)}},{waitUntil(){}});
  const headers=new Headers(result.headers);
  headers.set('Cache-Control','private, no-store');headers.set('Vary','Cookie');
  return new Response(result.body,{headers,status:result.status});
 }catch{return send({error:'官网食品或世界时钟暂不可用',code:'official_apple_unavailable'},503)}
}
