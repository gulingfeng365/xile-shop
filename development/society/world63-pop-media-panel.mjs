// Pure panel: transport is supplied by the protected exact-path host. No imports
// from game state or live actors; UI checks never substitute for server admission.
export function mountMediaDesk(parent,io){
 if(!parent?.ownerDocument||!io||!['reporter','editor','reader'].includes(io.role)||typeof io.latest!=='function')return null;
 const doc=parent.ownerDocument,box=doc.createElement('section');box.setAttribute('aria-label','报社独立试点');
 const heading=doc.createElement('h3'),notice=doc.createElement('p'),status=doc.createElement('p'),actions=doc.createElement('div');
 heading.textContent='报社 · 模拟采访简报';notice.textContent='这是试点素材，不是正式新闻；单次归档不发放工资。';
 status.setAttribute('aria-live','polite');box.append(heading,notice,status,actions);parent.append(box);
 let busy=false;
 function btn(label,fn){const b=doc.createElement('button');b.type='button';b.textContent=label;b.onclick=async()=>{
  if(busy)return;busy=true;try{await fn()}catch{status.textContent='报社试点暂不可用，请重试。'}finally{busy=false}
 };actions.append(b)}
 function base(){actions.replaceChildren();
  if(io.role==='reporter'&&typeof io.source==='function'&&typeof io.file==='function')btn('听取模拟录音',async()=>{
    const s=await io.source();if(!s?.ok){status.textContent='记者尚未签到或资料不可用。';return}
    if(s.formal!==false||!Array.isArray(s.options)||s.options.length!==3)return;
    status.textContent=s.prompt;actions.replaceChildren();for(const category of s.options)btn('归入'+category,async()=>{
       const r=await io.file(category);status.textContent=r?.ok?r.label:'未提交：请核对当班状态及是否已交稿。';base();
    });
  });
  if(io.role==='editor'&&typeof io.review==='function')btn('校验采访底稿',async()=>{
   const r=await io.review();status.textContent=r?.ok?r.label:'没有可审核的稿件，或编辑未到岗。';
  });
  btn('查看试点简报',async()=>{const r=await io.latest();status.textContent=r?.formal===false&&r.status==='published'?r.label:'尚无已核验的模拟简报。'});
 }
 base();return box;
}

// Dedicated panel's connection to the existing unified gateway. The initial
// GET determines the authenticated role; caller supplies no UID, actor or token.
export async function connectMediaPanel(fetcher=globalThis.fetch){
 if(typeof fetcher!=='function')return null;
 const url='/api/world/world63/pop-multi-service/media',headers={'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'};
 async function request(body){
  try{
   const r=await fetcher(url,{method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers,...(body?{body:JSON.stringify(body)}:{})});
   if(!r.ok)return null;const j=await r.json();
   if(j?.ok!==true||j.formal!==false||j.synthetic!==true||j.profession!=='media'||!['reporter','editor','reader'].includes(j.role)||j.view?.ok!==true||j.view.formal!==false)return null;
   return j;
  }catch{return null}
 }
 const admission=await request();if(!admission)return null;const role=admission.role;
 const act=async body=>{const j=await request(body);return j?.role===role?j.view:null};
 const latest=async()=>{const r=await request();return r?.role===role?r.view.published:null};
 const io={role,latest};
 if(role==='reporter'){
  io.source=()=>act({action:'listen'});
  io.file=category=>typeof category==='string'?act({action:'file',choice:category}):null;
 }
 if(role==='editor')io.review=()=>act({action:'review'});
 return io;
}
export async function mountConnectedMediaDesk(parent,fetcher=globalThis.fetch){
 const io=await connectMediaPanel(fetcher);return io?mountMediaDesk(parent,io):null;
}
