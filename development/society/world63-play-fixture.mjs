// Local test factory only. This does not export a deployable Worker and cannot
// take an external DB, user service, ticket service or production clock.
import {readFileSync} from 'node:fs';
import {national} from '../../site/city2d-grid.js';
import worker,{hash} from './worker.mjs';
import {guest,sandbox} from './preview.mjs';

const root='/world63-assets/', api='/api/world/world63/society';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie'};
const reply=(error,status)=>Response.json({error},{status,headers});
const loopback=/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/;

export function world63PlayFixture(files,{origin,paused=false,linked=false}={}){
 if(!national||process.env.CITY_NATIONAL!=='1')throw Error('Fixture requires CITY_NATIONAL=1 before module load');
 if(typeof origin!=='string'||!loopback.test(origin)||new URL(origin).port===''||typeof paused!=='boolean'||typeof linked!=='boolean')
  throw Error('Fixture requires a canonical HTTP loopback address and an explicit test clock mode');
 const {db,XILE_DB}=sandbox(':memory:');
 // Local mode can only reference the same ephemeral DB and its own cookie.
 // No real-world session, data, test account, or binding can be imported.
 const cookie=linked?'trial_id=':'__Host-xile_session=';
 if(linked)for(const name of ['youdan-loans','youdan-credit'])
  db.exec(readFileSync(new URL('../../database/migrations/'+name+'.sql',import.meta.url),'utf8'));
 const assets=new Map(Object.entries(files));
 const start=performance.now();
 const clock=()=>({worldMs:3600000+(paused?0:Math.floor((performance.now()-start)*50)),
  rate:paused?0:50,paused,revision:1});
 const env={SOCIETY:'enabled',XILE_DB,WORLD_CLOCK:{fetch(req){
  if(new URL(req.url).pathname!=='/api/world/clock')throw Error('Unexpected fixture clock path');
  return Response.json(clock())
 }}};
 if(linked)Object.assign(env,{SOCIETY:'sandbox',SOCIETY_LINKED:'isolated',SOCIETY_HOME_MARKET:'isolated'});
 const field=sql=>db.prepare(sql).get()?.n??0;
 return {
  async fetch(request){
   const url=new URL(request.url);
   if(url.origin!==origin)return reply('仅允许本地试玩。',404);
   if(url.pathname==='/fixture-login'&&request.method==='GET'){
    const {token}=await guest(db,2000);
    return new Response(null,{status:302,headers:{...headers,Location:'/open-world',
     'Set-Cookie':cookie+token+(linked?'':'; Secure')+'; HttpOnly; SameSite=Lax; Path=/'}});
   }
   if(url.pathname===api||url.pathname===api+'/presence'){
    if(request.headers.get('X-Xile-Map-Mode')!=='national-63')return reply('地图运行模式不匹配。',403);
    // Rewrite only the pathname; retain Origin, Cookie, payload and method.
    url.pathname=url.pathname===api?'/api/world/society':'/api/world/society/presence';
    const result=await worker.fetch(new Request(url,request),env);
    if(result.ok&&url.pathname==='/api/world/society')
     return Response.json({...await result.json(),preview:true},{status:result.status,headers});
    return result
   }
   if(url.pathname==='/api/world/clock'&&request.method==='GET')return Response.json(clock(),{headers});
   const page=url.pathname==='/open-world';
   const path=page?'/open-world.html':url.pathname.startsWith(root)?'/'+url.pathname.slice(root.length):'';
   const asset=path&&assets.get(path);
   if(!asset||(!page&&path.endsWith('.html')))return reply('未找到本地试玩路径。',404);
   if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{...headers,Allow:'GET, HEAD'}});
   if(page){
    const token=request.headers.get('cookie')?.split(/;\s*/).find(c=>c.startsWith(cookie))?.slice(cookie.length);
    const session=token&&await XILE_DB.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?')
     .bind(await hash(token),new Date().toISOString()).first();
    if(!session)return reply('请先登录本地试玩。',401)
   }
   const mime=path.endsWith('.html')?'text/html':path.endsWith('.css')?'text/css':'text/javascript';
   const connect=page?`${origin}${api} ${origin}${api}/presence`:"'none'";
   const csp=`default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src ${connect}; frame-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`;
   const bytes=Uint8Array.from(atob(asset),c=>c.charCodeAt(0));
   return new Response(request.method==='HEAD'?null:new Response(bytes).body.pipeThrough(new DecompressionStream('gzip')),
    {headers:{...headers,'Content-Type':mime+'; charset=utf-8','Content-Security-Policy':csp,
      'X-City2D-Version':'world63-play-fixture-r1'}})
  },
  // Evidence and shutdown are not HTTP endpoints.
  audit(){return {
   users:field('SELECT count(*) AS n FROM users'),
   world:field('SELECT version AS n FROM society_world WHERE singleton=1'),
   receipts:field("SELECT count(*) AS n FROM society_receipts WHERE actor<>''"),
   positions:field('SELECT count(*) AS n FROM society_presence')
  }},
  close(){db.close()}
 }
}
