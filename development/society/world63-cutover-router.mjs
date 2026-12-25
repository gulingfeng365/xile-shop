import {serviceRoleForPath} from './world63-occupation-service-entry-contract.mjs';
// Production route composition: keep the official services at their existing paths.
const canonical='/open-world';
const aliases=new Set(['/map','/map/','/open-world/','/city2d','/city2d/']);
const links=[
 ['/account#desk','账户'],['/telecom','营业厅'],['/services','身份证与公共服务'],['/elections','选举与公投'],
 ['/shop#shop','喜乐便利店'],['/bank','银行'],['/phone','手机'],['/mailbox','信箱'],
 ['/neighbors','街坊名册'],['/reading#reading','阅览室'],['/city-hall','市政厅'],['/assembly','议会'],
 ['/archive#archive','档案馆'],['/home','我的家'],['/cart','购物车']
];
const landing=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>喜乐.shop｜开放世界</title><style>
:root{font:16px/1.65 system-ui,sans-serif;color:#20382f;background:#faf3e6}*{box-sizing:border-box}body{margin:0;padding:clamp(1rem,5vw,4rem)}main{max-width:52rem;margin:auto}h1{font-size:clamp(2rem,5vw,3.75rem);line-height:1.1;margin:.25em 0}.sub{color:#476253;margin-bottom:1.4rem}.enter,nav a{display:inline-block;padding:.7rem 1rem;border-radius:.55rem;text-decoration:none;color:#20382f;background:#fffdf8;border:1px solid #d7d2be}.enter{background:#264d3b;color:#fffdf8;font-weight:700}nav{display:grid;grid-template-columns:repeat(auto-fit,minmax(9rem,1fr));gap:.5rem;margin-top:1rem}a:focus-visible{outline:3px solid #a15c23;outline-offset:3px}
</style><main><p>喜乐.shop</p><h1>喜乐开放世界</h1><p class="sub">从全国 63 城地图出发。使用原官网账户，不需要再注册一次。</p><a class="enter" href="${canonical}">进入 63 城地图</a><h2>官网服务</h2><nav aria-label="官网服务">${links.map(([url,name])=>`<a href="${url}">${name}</a>`).join('')}</nav></main></html>`;
const head={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
export function world63CutoverRouter(owner){
 return {
  fetch(request,env){
   const {pathname}=new URL(request.url);
   if(pathname==='/'||aliases.has(pathname)){
    if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{...head,Allow:'GET, HEAD'}});
    if(pathname!=='/')return new Response(null,{status:302,headers:{...head,Location:canonical}});
    return new Response(request.method==='HEAD'?null:landing,{headers:{...head,'Content-Type':'text/html; charset=utf-8',
     'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"}});
   }
   if(pathname===canonical||pathname.startsWith('/world63-assets/')||
      pathname==='/api/world/world63/home-build'||
      pathname==='/api/world/world63/pop-pilot'||serviceRoleForPath(pathname)!==null||
      pathname==='/api/world/world63/society'||pathname.startsWith('/api/world/world63/society/'))
    return owner.fetch(request,env);
   return new Response(null,{status:404,headers:head});
  }
 };
}
