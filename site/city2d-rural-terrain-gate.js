// District geometry admission gate for map callers; public map bytes only.
// No movement, position, identity, wallet, title or route action is authored here.
export function createRuralTerrainGate({loader,prepareDistrict,districtAt,isReady,maxViewportDistricts=12,now=()=>performance.now()}={}){
 if(!loader?.load||typeof prepareDistrict!=='function'||typeof districtAt!=='function'||typeof isReady!=='function'||!Number.isSafeInteger(maxViewportDistricts)||maxViewportDistricts<1||maxViewportDistricts>64)throw Error('invalid terrain gate');
 let scope=null,generation=0,routeToken=0;const pending=new Map(),failed=new Map(),pins=new Map();
 const pointDistrict=p=>{if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))throw Error('invalid map point');return districtAt(...p)};
 const required=points=>{if(!Array.isArray(points)||points.length>512)throw Error('invalid terrain target set');return [...new Set(points.map(pointDistrict).filter(d=>d&&loader.knownDistrict(d)))]};
 function ensure(d){if(!d||!loader.knownDistrict(d)||isReady(d))return Promise.resolve(true);if(failed.has(d))return Promise.resolve(false);if(pending.has(d))return pending.get(d);
  const p=Promise.resolve().then(()=>prepareDistrict(d)).then(()=>{if(!isReady(d))throw Error('unverified district installation');return true}).catch(e=>{failed.set(d,{at:now(),reason:String(e?.message||'district-load-failed').slice(0,180)});return false}).finally(()=>pending.delete(d));pending.set(d,p);return p
 }
 function setScope(next){if(next===scope)return;scope=next;generation++;routeToken++;for(const release of pins.values())release();pins.clear()}
 function describe(ds){const missing=ds.filter(d=>!isReady(d)),errors=missing.filter(d=>failed.has(d)).map(d=>({district:d,...failed.get(d)}));return{state:!missing.length?'ready':errors.length?'failed':'loading',districts:ds.slice(),missing,errors}}
 function guardPoint(x,y){if(!Number.isFinite(x)||!Number.isFinite(y))return false;const d=pointDistrict([x,y]);if(!d||!loader.knownDistrict(d)||isReady(d))return true;void ensure(d);return false}
 function preload(points){const ds=required(points);for(const d of ds)if(!isReady(d))void ensure(d);return describe(ds)}
 function viewport(points){const ds=required(points);if(ds.length>maxViewportDistricts)return{state:'failed',missing:ds,errors:[{reason:'viewport-district-budget'}]};for(const [d,release]of pins)if(!ds.includes(d)){release();pins.delete(d)}for(const d of ds)if(!pins.has(d))pins.set(d,loader.pin(d));return preload(points)}
 async function wait(points){const ds=required(points);await Promise.all(ds.map(ensure));return describe(ds)}
 function cancelRoute(){routeToken++}
 async function route(points,action){if(typeof action!=='function'||scope==null)return{state:'rejected'};const token=++routeToken,gen=generation;const ds=required(points),releases=ds.map(d=>loader.pin(d));try{const result=await wait(points);if(token!==routeToken||gen!==generation)return{state:'cancelled'};if(result.state!=='ready')return result;action();return{state:'ready',executed:true}}finally{for(const release of releases)release()}}
 function retry(district){if(!failed.has(district))return Promise.resolve(isReady(district));failed.delete(district);return ensure(district)}
 return Object.freeze({setScope,guardPoint,preload,viewport,wait,route,cancelRoute,retry,status:points=>describe(required(points)),statusDistricts:ds=>describe(ds.filter(d=>loader.knownDistrict(d))),metrics:()=>({generation,pending:[...pending.keys()],failed:[...failed.keys()],viewportPinned:[...pins.keys()]})})
}