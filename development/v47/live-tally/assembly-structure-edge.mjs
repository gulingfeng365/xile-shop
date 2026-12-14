// Standalone public-only front for the existing Assembly page. No KV/D1,
// account data, election publication, private APIs, or scheduled events.
const BASE='https://xile-shop.pages.dev';
const CSS_PATH='/assembly-election-directory.css';
const JS_PATH='/assembly-election-directory.js';
const SCOPE='xile-chamber-structure-v1';
const ASSETS='<link rel="stylesheet" href="'+CSS_PATH+'?v=1"><script defer src="'+JS_PATH+'?v=1"></script>';
const TIER=[
 ['federal','联邦议会',500,150],['state','州议会',250,100],['city','市议会',150,50],['district','区议会',50,20],
];
const PARTIES=['民主联盟党','社会民主党','保守党'];
const CARD=`<section class="as-panel xcd" id="${SCOPE}" aria-labelledby="xcd-title">
 <h2 id="xcd-title">四级议会选举</h2>
 <p>正式全国议会选举只能由超级管理员发起。玩家与政治 NPC 符合本级资格后一人一票，从政党名单或独立候选名单中选一项。</p>
 <p><a href="/territories">全国政区表</a> · <a href="/territories/stations">规划投票站目录</a></p>
 <div class="xcd-tiers">${TIER.map(([tier,label,total,independent])=>`
  <article class="xcd-tier" data-election-tier="${tier}" aria-labelledby="xcd-${tier}">
   <h3 id="xcd-${tier}">${label}</h3>
   <p>法定 ${total} 席：政党名单 ${total-independent} 席，独立人士保留 ${independent} 席。</p>
   <div class="xcd-lists"><section><h4>政党名单</h4>
   ${tier==='federal'?'<p>初始政党：'+PARTIES.join('、')+'。</p>':''}
   <p>本级尚无获核准的参选政党名单。</p></section>
   <section><h4>独立候选名单</h4><p>本级尚无获核准的独立候选名单。</p></section></div>
  </article>`).join('')}</div>
 <p class="xcd-note">这是法定结构和名单栏目，不是选票。目前未开放新的正式议会选举。名单核准后，投票期间只更新参与人数；关票后锁定参与人数和投票率，逐站公布结果。</p>
</section>`;

const CSS=`#${SCOPE}{margin:1.25rem 0}#${SCOPE} h2{margin-top:0}
#${SCOPE} .xcd-tier{border:1px solid #c6d3c9;border-radius:10px;margin:0.8rem 0;padding:0.9rem;min-width:0}
#${SCOPE} .xcd-tier h3,#${SCOPE} .xcd-tier h4{margin:0 0 .45rem}
#${SCOPE} .xcd-lists{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(13rem,100%),1fr));gap:.8rem}
#${SCOPE} .xcd-lists section{background:#f3f7f1;color:#18332d;border-radius:6px;padding:.75rem}
#${SCOPE} .xcd-note{font-size:.92rem}
${TIER.map(([id])=>`main:has(#parliament [data-tier="${id}"][aria-pressed="true"]) #${SCOPE} .xcd-tier:not([data-election-tier="${id}"]){display:none}`).join('\n')}
`;

const SCRIPT=`(() => {
  'use strict';
  const container=document.getElementById('parliament');
  if(!container)return;
  const buttons=Array.from(container.querySelectorAll('[data-tier][aria-pressed]'));
  function readTier(){
    const requested=new URL(location.href).searchParams.get('tier');
    const button=buttons.find(b=>b.dataset.tier===requested);
    if(button&&button.getAttribute('aria-pressed')!=='true')button.click();
  }
  readTier();
  addEventListener('popstate',readTier);
})();`;

const headEnd=/<\/head>/i;
const board=/<(?:header|section)\b[^>]*\bid=(['"])proposal-board\1[^>]*>/i;
export function injectAssembly(html){
 if(typeof html!=='string'||html.length>250000||!html.includes('id="parliament"')||html.includes('id="'+SCOPE+'"')||
  !headEnd.test(html)||!board.test(html))return html;
 return html.replace(headEnd,m=>ASSETS+m).replace(board,m=>CARD+m);
}

const assetHeaders=(type)=>({'content-type':type,'cache-control':'public,max-age=600','x-content-type-options':'nosniff'});
function nextHeaders(request,forHtml){
 const h=new Headers();
 // Public Pages assets never need cookies or Authorization: account and
 // ballots are loaded by their untouched same-origin /api routes.
 const names=forHtml?['Accept','Accept-Language']:['Accept','Accept-Language','If-None-Match','If-Modified-Since','Range','If-Range'];
 for(const name of names){const v=request.headers.get(name);if(v)h.set(name,v);}
 h.set('Accept-Encoding','identity');
 return h;
}
export function createAssemblyStructureWorker({fetchOrigin=fetch}={}){
 return {
  async fetch(request){
   const u=new URL(request.url);
   if(!/^\/assembly/.test(u.pathname))return new Response('Not found',{status:404});
   if(request.method!=='GET'&&request.method!=='HEAD')return new Response(null,{status:405,headers:{allow:'GET, HEAD'}});
   if(u.pathname===CSS_PATH)return new Response(request.method==='HEAD'?null:CSS,{headers:assetHeaders('text/css; charset=utf-8')});
   if(u.pathname===JS_PATH)return new Response(request.method==='HEAD'?null:SCRIPT,{headers:assetHeaders('application/javascript; charset=utf-8')});
   const isAssembly=u.pathname==='/assembly'||u.pathname==='/assembly/';
   const target=new URL(BASE);
   target.pathname=isAssembly?'/assembly':u.pathname;
   target.search=u.search;
   const origin=await fetchOrigin(target,{method:request.method,headers:nextHeaders(request,isAssembly),redirect:'manual'});
   if(!isAssembly)return origin;
   if(origin.status!==200||!(origin.headers.get('content-type')??'').toLowerCase().startsWith('text/html'))return origin;
   const headers=new Headers(origin.headers);
   headers.set('cache-control','no-store');headers.set('x-xile-view','chamber-structure-v1');
   for(const name of ['content-length','content-encoding','etag','last-modified','set-cookie'])headers.delete(name);
   if(request.method==='HEAD')return new Response(null,{status:200,headers});
   return new Response(injectAssembly(await origin.text()),{status:200,headers});
  }
 };
}
export default createAssemblyStructureWorker();
