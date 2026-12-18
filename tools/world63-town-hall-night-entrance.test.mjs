// CITY_NATIONAL=1 node tools/world63-town-hall-night-entrance.test.mjs BASELINE_CITY2D_JS
import {readFileSync} from 'node:fs';
process.env.CITY_NATIONAL='1';
const modules={
 'site/city2d-region.js':await import('../site/city2d-region.js'),
 'site/city2d-roam.js':await import('../site/city2d-roam.js'),
 'site/city2d-streets.js':await import('../site/city2d-streets.js'),
 'site/city2d-geometry.js':await import('../site/city2d-geometry.js')
};
const run=(v, old, newer, projection)=>{
 const g=v("site/city2d-region.js"),w=v("site/city2d-roam.js").expand(g.region(g.simulate(0)),0,()=>{}),street=v("site/city2d-streets.js"),geo=v("site/city2d-geometry.js");
 const lift=new Function(projection.replace(/^export /gm,"")+"\nreturn screenLift;")();
 const center=[8931086,7699320],source=[8931036,7699328],t=w.at(...center),door=t.stops['district-1-0'];
 const {column,row,width,originY}=g,blocks=[];
 for(let i=column(t.x)-1;i<=column(t.x)+1;i++)for(let j=row(t.y)-1;j<=row(t.y)+1;j++){const a=w.at(i*width,originY(j));if(a&&!blocks.includes(a))blocks.push(a)}
 const walk=(x,y)=>!geo.blocker("street",x,y,w,true);
 const foot=(x,y)=>walk(x,y)&&street.pedestrianRoadPlace(w.at(x,y),x,y)!=="road";
 const nearPoint=p=>Object.keys(w.at(...p).stops).find(id=>Math.hypot(w.at(...p).stops[id][0]-p[0],w.at(...p).stops[id][1]-p[1])<29);
 const approach=Array.from({length:205},(_,i)=>[source[0]+(center[0]-source[0])*i/204,source[1]+(center[1]-source[1])*i/204]);
 if(!approach.every(p=>foot(...p))||nearPoint(source)==='district-1-0'||nearPoint(approach.at(-1))!=='district-1-0')throw Error("not reachable original door");
 const painter=raw=>{
  const block=raw.match(/  if\(!indoor\(\)&&nightMix>0\)\{[\s\S]*?(?=\n  canvas.dataset.speech)/)[0];
  const gate=raw.match(/function cloudTownHallNightDoor\([\s\S]*?(?=\nconst drivingLook)/)?.[0]??'';
  return new Function("opts","world","blocks","streetLightPoints","screenLift","walkable","pedestrianRoadPlace",[
   "const {ctx,cam,yawAngle,nightMix,x,y,rejected,car,onboard}=opts;const indoor=()=>false,world63OwnerPlay=true;",
   "const cycleRide=false,cab=false,silverRide=onboard,coastRide=false,bridgeRide=false,roadTrip=false;",
   "const towerExtent=lot=>lot.h,society={visualReturnScope:()=>rejected?null:'same-scene',sessionRejected:()=>rejected};",
   gate,block].join("\n"));
 };
 const A=painter(old),B=painter(newer);
 const run=(p,overrides={})=>{
  const lights=[],ctx={save(){},restore(){},fillRect(){},createRadialGradient(x,y,z,u,v,r){const q={x,y,r};lights.push(q);return{addColorStop(i,color){if(i===0)q.color=color}}}};
  p({ctx,cam:{left:center[0]-480,right:center[0]+480,top:center[1]-350,bottom:center[1]+350},yawAngle:Math.PI,nightMix:1,x:source[0],y:source[1],...overrides},
   w,blocks,street.streetLightPoints,lift,walk,street.pedestrianRoadPlace);
  return lights;
 };
 const before=run(A),after=run(B);
 const nearest=Math.min(...before.map(k=>Math.hypot(k.x-center[0],k.y-center[1])-k.r));
 const signal=after.find(z=>z.color==="#ffe49ce8"),oldRest=after.filter(z=>z!==signal);
 if(nearest<10||signal?.x!==center[0]||signal.y!==center[1]||signal.r!==14||JSON.stringify(oldRest)!==JSON.stringify(before))throw Error("not exact one ground point");
 for(const condition of [{rejected:true},{car:true},{onboard:true},{nightMix:0},{yawAngle:0},{x:center[0],y:center[1]+45},{x:8931076,y:7698920}]){
 if(JSON.stringify(run(A,condition))!==JSON.stringify(run(B,condition)))throw Error("changed "+JSON.stringify(condition));
 }
 return {place:door[2],action:door[3],source,center,side:"south",walkMetres:Math.hypot(source[0]-center[0],source[1]-center[1])/24,edgeSamples:205,oldGlows:before.length,newGlows:after.length,oldNearestGlowGap:nearest,signal};
};
const old=readFileSync(process.argv[2],'utf8'),candidate=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8'),
 projection=readFileSync(new URL('../site/city2d-projection.js',import.meta.url),'utf8');
console.log(JSON.stringify(run(name=>modules[name],old,candidate,projection)));
