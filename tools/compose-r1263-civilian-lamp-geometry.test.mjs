// Actual source geometry-only contracts; no browser/game/runtime startup.
import{readFileSync}from'node:fs';import{spawnSync}from'node:child_process';import{createHash}from'node:crypto';import assert from'node:assert/strict';
import{stageR1263CivilianLampGeometry,originalR1263VehicleSlot}from'./compose-r1263-civilian-lamp-geometry.mjs';
const [entryPath,workerPath]=process.argv.slice(2),entry=readFileSync(entryPath,'utf8'),worker=readFileSync(workerPath,'utf8');
const old=originalR1263VehicleSlot(entry,'city2d-vehicles.js').raw,staged=stageR1263CivilianLampGeometry(old),raw=staged.source;
assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:raw,encoding:'utf8'}).status,0);
const catalogRaw=originalR1263VehicleSlot(worker,'city2d-catalog.js').raw,projectionRaw=originalR1263VehicleSlot(entry,'city2d-projection.js').raw;
const catalog=Function(catalogRaw.replace(/^export /gm,'')+';return catalog')(),civilian=Object.fromEntries(Object.entries(catalog).filter(([,m])=>m.group<=12));
const models=Function('catalog',raw.slice(raw.indexOf('export const models='),raw.indexOf('const tones=')).replace(/^export /gm,'')+';return models')(civilian);
const originalLens=Function(old.slice(old.indexOf('function carLampLens('),old.indexOf('function endLampStrip('))+';return carLampLens')();
const {cap,lens}=Function(raw.slice(raw.indexOf('function carLampCap('),raw.indexOf('function civilianLights('))+';return {cap:carLampCap,lens:civilianCarLampLens}')();
const vehiclePose=Function('const tau=Math.PI*2;'+raw.slice(raw.indexOf('const stepYaw='),raw.indexOf('function shell(')).replace(/^export /gm,'')+';return vehiclePose')();
const bodyPitch=Number(projectionRaw.match(/export const groundPitch=([^;]+);/)[1]);
const snippet=raw.slice(raw.indexOf(' const source=v=>{',raw.indexOf('export function beams(')),raw.indexOf(' c.save();c.translate(x,y);',raw.indexOf('export function beams(')));
const beamSource=Function('ca','sa','lensU','lens','bodyPitch','roadPitch','rise',snippet+';return source');
const eq=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b);
const makeLights=s=>Function('const ink="#263e3c",ivory="#fff4d1";'+s.slice(s.indexOf('function carLamp'+(s===raw?'Cap':'Lens')+'('),s.indexOf('function roofRails('))+';return '+(s===raw?'civilianLights':'lights'))();
const oldLights=makeLights(old),newLights=makeLights(raw);
function actualLensFaces(f,x,w,h,front,movement){const faces=[],g={addColorStop(){}};const ctx={createRadialGradient(){return g},fillRect(){}},p={face(points,k,e){faces.push({points,k,e})},stroke(){},P(...v){return v}};f(ctx,p,x,w,h,front,true,movement);return faces.slice(3)}
let oldOutside=0,oldDetached=0,pointChecks=0,beamChecks=0,actualPaintVertices=0,oldActualOutside=0;
for(const [name,[l,w,h]]of Object.entries(models)){
 const prev=originalLens(w,h),next=lens(w,h);
 assert.ok(next.to>next.from,name+' visible lens');
 function expected(z){const a=z<h-4?[5,l-2,w-5,h-4,l,w-4]:[h-4,l,w-4,h,l-1,w-6];const t=(z-a[0])/(a[3]-a[0]);return{u:a[1]*(1-t)+a[4]*t,v:a[2]*(1-t)+a[5]*t}}
 if(w-3>expected(h-2).v)oldOutside++;if(Math.abs(l-expected(prev.z).u)>1e-9)oldDetached++;
 for(const z of [h-8,h-7,next.bottom,next.z,h-4,next.top,h-2]){const a=cap(l,w,h,z),b=expected(z);eq(a.u,b.u);eq(a.v,b.v);assert.ok(a.u<=l&&a.v<=w);pointChecks++;if(z>=next.bottom&&z<=next.top)assert.ok(next.to<=a.v)}
 for(const d of [-1,1])for(const beam of ['off','low','high']){
 const movement={beam,reversing:d<0};
 for(const f of actualLensFaces(oldLights,d*l,w,h,d>0,movement))for(const [u,v,z]of f.points)if(Math.abs(Math.abs(u)-expected(z).u)>1e-9||Math.abs(v)>expected(z).v+1e-9)oldActualOutside++;
 for(const f of actualLensFaces(newLights,d*l,w,h,d>0,movement))for(const [u,v,z]of f.points){const b=expected(z);eq(Math.abs(u),b.u);assert.ok(Math.abs(v)<=b.v+1e-9);actualPaintVertices++}
 }
 for(const angle of Array.from({length:33},(_,i)=>i*Math.PI/16+.017)) for(const orbit of [0,.27,-1.1])for(const [pitch,roadPitch]of [[orbit?bodyPitch:.54,orbit?bodyPitch:1],[orbit?bodyPitch:.43,1]]){
  const {ca,sa}=vehiclePose(angle,orbit),rise=Math.sqrt(1-pitch*pitch),u=cap(l,w,h,next.z).u,source=beamSource(ca,sa,u,next,pitch,roadPitch,rise),mouth=Math.min(1.5,(next.to-next.from)/2);
  for(const d of [-1,1])for(const v of [d*next.v-mouth,d*next.v+mouth]){const [a,b]=source(v);eq(a*ca-b*sa,u*ca-v*sa);eq((a*sa+b*ca)*roadPitch,(u*sa+v*ca)*pitch-next.z*rise);beamChecks++}
 }
}
assert.equal(oldOutside,Object.keys(models).length);assert.equal(oldDetached,Object.keys(models).length);
// The public coach renderer and beam source cap length are unmodified. Only
// the original civil ordinary end lamp artwork and its near-cone anchor change.
const transit=s=>s.slice(s.indexOf('export function transitVehicle('),s.indexOf('export function beams('));
assert.equal(transit(old),transit(raw));assert.ok(raw.includes('const lensU=civil?carLampCap(length,width,h,lens.z).u:length;'));
// Fallback original lamp functions remain byte-exact; disallowed catalogue
// test styles are generic boundary sentinels, not equipment models.
const oldBlock=old.slice(old.indexOf('function carLampLens('),old.indexOf('function roofRails('));
assert.ok(raw.includes(oldBlock));
const guardSource=raw.slice(raw.indexOf('function civilianLampStyle('),raw.indexOf('// Original sill/lower/belt'));
const genericCatalog={...civilian,'generic-outside':{group:13},'generic-invalid':{group:0},'generic-illustration':{group:1}};
const testGuard=Function('catalog','vehicleIllustration',guardSource+';return civilianLampStyle')(genericCatalog,s=>s==='generic-illustration');
for(const style of Object.keys(models))assert.ok(testGuard(style));
for(const style of ['generic-outside','generic-invalid','generic-illustration','unknown'])assert.equal(testGuard(style),false);
const originalLight=originalR1263VehicleSlot(worker,'city2d-vehicle-lights.js').raw;
const beamFootprint=Function(originalLight.replace(/^export /gm,'')+';return beamFootprint')();
const oldHelpers=old.slice(old.indexOf('function carLampLens('),old.indexOf('function lights('));
const newHelpers=raw.slice(raw.indexOf('function carLampLens('),raw.indexOf('function roofRails('));
function beamFunction(s){const fn=s.slice(s.indexOf('export function beams('),s.indexOf('// Three articulated low-floor sections',s.indexOf('export function beams('))).replace(/^export /gm,'');
 return Function('models','catalog','vehicleIllustration','vehiclePose','groundPitch','heightFactor','beamFootprint','stand',(s===raw?newHelpers:oldHelpers)+fn+';return beams')({...models,'generic-outside':models.sedan,'generic-invalid':models.sedan,'generic-illustration':models.sedan},genericCatalog,x=>x==='generic-illustration',vehiclePose,bodyPitch,p=>Math.sqrt(1-p*p),beamFootprint,()=>{})}
function trace(fn,style,mode,a,orbit,pitch){const log=[],gradient={addColorStop:(...x)=>log.push(['stop',...x])},ctx={orbit,flatOrbit:false,createLinearGradient:(...x)=>(log.push(['gradient',...x]),gradient)};for(const n of ['save','restore','translate','scale','rotate','beginPath','moveTo','lineTo','fill'])ctx[n]=(...args)=>log.push([n,...args]);fn(ctx,0,0,a,style,mode,pitch);return log}
const oldBeam=beamFunction(old),newBeam=beamFunction(raw);let fallbackChecks=0;
for(const style of ['generic-outside','generic-invalid','generic-illustration','unknown',[120,30,72]])for(const mode of ['off','low','high'])for(const a of [0,.8,-2.1])for(const orbit of [0,.27]){assert.deepEqual(trace(newBeam,style,mode,a,orbit,undefined),trace(oldBeam,style,mode,a,orbit,undefined));fallbackChecks++}
console.log(JSON.stringify({fallbackChecks,originalFallbackLampFunctionsByteExact:true,sourceOnly:true,civilianModels:Object.keys(models).length,originalOutside:oldOutside,originalDetached:oldDetached,pointChecks,beamChecks,actualPaintVertices,oldActualOutside,oldNewCoachRendererIdentical:true,exactInverse:true,fullLeafSyntax:true,officialAcceptance:false}));
