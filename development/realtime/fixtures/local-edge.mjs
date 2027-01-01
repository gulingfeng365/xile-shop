// Miniflare only. OWNER resolves through the test's R849 Node guest fixture.
// There is no public control path and no binding to a production Worker.
import {areaClass,openRegion} from '../src/worker.mjs';
import {realtimeRoute,refuse} from '../src/gateway.mjs';
const bounds={width:17496360,minY:0,maxY:16488560,metre:24,cell:6144};
const authorize=async(request,env)=>{
 const r=await env.OWNER.fetch('https://owner.invalid/read',{headers:{Cookie:request.headers.get('Cookie')??''}});
 return r.ok?await r.json():r.status;
};
export const TestArea=areaClass({bounds,current:()=>true});
const route=realtimeRoute({authorize,dispatch:openRegion,bounds,origin:'https://fixture.invalid',
 enabled:env=>env.ISOLATED==='local-only'});
export default {async fetch(request,env){return await route(request,env)??refuse(404)}};
