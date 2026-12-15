import {appearance} from './api.mjs';
import {assets,shell} from './worker-assets.mjs';
export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 if(path==='/api/avatar-appearance')return appearance(request,env);
 if(path==='/avatar'){
   if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{allow:'GET, HEAD'}});
   const original=await env.WORKSHOP_BASE.fetch(request);
   if(!original.ok||!original.headers.get('content-type')?.includes('text/html'))return original;
   const headers=new Headers(original.headers);headers.set('x-xile-character-workshop','appearance-and-stats-v2');headers.set('cache-control','no-cache');
   for(const k of ['content-length','etag','last-modified'])headers.delete(k);
   if(request.method==='HEAD')return new Response(null,{status:200,headers});
   const html=new HTMLRewriter()
    .on('head',{element(e){e.append('<link rel="stylesheet" href="/character-studio/studio.css?v=1"><script type="module" src="/character-studio/editor.mjs?v=2"></script>',{html:true});}})
    .on('script[src^="/avatar-face-widget.mjs"]',{element(e){e.remove();}})
    .on('#av-face-panel',{element(e){e.remove();}})
    .on('header.av-title',{element(e){e.after(shell,{html:true});}})
    .transform(original);
   return new Response(html.body,{status:original.status,headers});
 }
 if(!Object.hasOwn(assets,path))return new Response('Not found',{status:404});
 if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{allow:'GET, HEAD'}});
 const type=path.endsWith('.css')?'text/css':'application/javascript';
 return new Response(request.method==='HEAD'?null:assets[path],{headers:{
    'content-type':type+'; charset=utf-8','cache-control':'no-cache','x-content-type-options':'nosniff','x-xile-character-studio':'v2'
 }});
}};
