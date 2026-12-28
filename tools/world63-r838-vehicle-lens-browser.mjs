// Real Chromium, actual R838 public vehicle renderer and dependencies.
// No account, map navigation, weapons, actual vehicle state or production data.
// Canvas pixels and path coordinates are measured through the real Canvas2D context.
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex'),data=s=>'data:text/javascript;base64,'+Buffer.from(s,'utf8').toString('base64');
export const R838_VEHICLE_INPUTS=Object.freeze({
  "/city2d-vehicles.js": "b8be59655c2c66887aa7308686d06ed89accb84d24e4e7bb235284d82b656c86",
  "/city2d-vehicle-lights.js": "2fb96e9d89eed4cf45f993f85283edba1cf47fd8fb51563f4dc67a519c60fdc1",
  "/city2d-projection.js": "88b07da187a700c6285675c24e9e002bda2d97ce2222a88465ec62804affd293",
  "/city2d-catalog.js": "8cedfd753d7803281a9855af7cc10c259f33bf8a559a6e27b94fab78d47760c8",
  "/city2d-depot-title.js": "08c22a538f7192940497bfa849f4f3ec5f353d67f443439e5764e0db506b9aa5",
  "/city2d-coachwork.js": "75e45fa5d86b95f3480df8c2aa2e681efe54a3b099146cb09b89c978db3a108e"
});
export const LENS_OPS=Object.freeze([
  [
    "function carLampLens(w,h){\n const from=9,to=w-6,bottom=h-6,top=h-3;\n return {from,to,bottom,top,v:(from+to)/2,z:(bottom+top)/2}\n}",
    "function carLampLens(w,h){\n // The bright lens fits in the existing outer lamp seat [8,w-3]. A\n // narrow microcar (half-width 15) previously had from===to===9, so\n // the visible light vanished while its cone still had a 3-unit mouth.\n const seatWidth=Math.max(0,w-11),inset=Math.min(1,seatWidth/4),from=8+inset;\n const to=Math.max(from,Math.min(w-3-inset,Math.max(w-6,from+Math.min(2.5,seatWidth/2)))),bottom=h-6,top=h-3;\n return {from,to,bottom,top,v:(from+to)/2,z:(bottom+top)/2}\n}"
  ],
  [
    " const lens=coach?endLampStrip(width-6):carLampLens(width,h);",
    " const lens=coach?endLampStrip(width-6):carLampLens(width,h);\n const mouth=Math.min(1.5,Math.max(0,(lens.to-lens.from)/2));\n if(!mouth)return;"
  ],
  [
    "c.moveTo(...source(d*lens.v-1.5));c.lineTo(end,d*far-spread);c.lineTo(end,d*far+spread);c.lineTo(...source(d*lens.v+1.5));",
    "c.moveTo(...source(d*lens.v-mouth));c.lineTo(end,d*far-spread);c.lineTo(end,d*far+spread);c.lineTo(...source(d*lens.v+mouth));"
  ]
]);
const one=(s,a,b)=>{const i=s.indexOf(a);if(i<0||s.indexOf(a,i+1)>=0)throw Error('vehicle lens slot');return s.slice(0,i)+b+s.slice(i+a.length)};
export function transformVehicleLens(source,reverse=false){
 const ops=reverse?[...LENS_OPS].reverse().map(([a,b])=>[b,a]):LENS_OPS;
 return ops.reduce((s,[a,b])=>one(s,a,b),source)
}
export async function runVehicleLensBrowser({files,chromiumExecutable,screenshotPath,playwright}={}){
 for(const [name,hash]of Object.entries(R838_VEHICLE_INPUTS))assert.equal(sha(files[name]),hash);
 const before=files['/city2d-vehicles.js'],after=transformVehicleLens(before);
 assert.equal(transformVehicleLens(after,true),before);
 const moduleURL=source=>{for(const name of Object.keys(R838_VEHICLE_INPUTS).filter(n=>n!=='/city2d-vehicles.js')){const re=new RegExp("['\" ](\\."+name.replaceAll('.','\\.')+"\\?v=[^'\"]+)['\"]",'g'),match=[...source.matchAll(re)];assert.equal(match.length,1,name);source=one(source,match[0][1],data(files[name]))}return data(source)};
 const oldURL=moduleURL(before),newURL=moduleURL(after);
 const {chromium}=playwright??require('playwright'),browser=await chromium.launch({executablePath:chromiumExecutable||undefined,headless:true});
 try{
 const context=await browser.newContext({viewport:{width:1320,height:900},deviceScaleFactor:1}),page=await context.newPage();let network=0,errors=[];await context.route('**/*',r=>{network++;return r.abort()});page.on('pageerror',e=>errors.push(e.message));
 await page.setContent('<!doctype html><meta charset="utf-8"><style>body{font:16px system-ui;background:#16232a;color:#fff;margin:12px}main{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}figure{margin:0}figcaption{padding:3px 8px}canvas{display:block;width:100%;height:auto;outline:1px solid #5e777d}</style><h2>R838 civilian headlamp lens — actual Canvas renderer comparison</h2><main id="grid"></main>');
 const result=await page.evaluate(async({oldURL,newURL})=>{
  const old=await import(oldURL),candidate=await import(newURL),pitchGround=.62;
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  const area=pts=>Math.abs(pts.reduce((n,p,i)=>{const q=pts[(i+1)%pts.length];return n+p[0]*q[1]-p[1]*q[0]},0))/2;
  function distanceToSegment(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy,t=l?Math.min(1,Math.max(0,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l)):0;return dist(p,[a[0]+dx*t,a[1]+dy*t])}
  function render(module,style,orbit=0,flat=false,face=.5*Math.PI,beam='low',show=false,label='',pitch){
   const canvas=document.createElement('canvas');canvas.width=900;canvas.height=700;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.fillStyle='#25363b';ctx.fillRect(0,0,900,700);
   const scale=2,actualYaw=face-orbit;
   ctx.orbit=orbit;ctx.flatOrbit=flat;ctx.translate(450,200);ctx.scale(scale,scale*(orbit&&!flat?pitchGround:1));ctx.rotate(orbit);
   const phasePaths={beam:[],body:[]};let phase='beam',points=[];
   const point=(x,y)=>{const p=ctx.getTransform().transformPoint(new DOMPoint(x,y));return [p.x,p.y]};
   const proxy=new Proxy(ctx,{get(o,k){
    if(k==='beginPath')return(...args)=>{points=[];return o.beginPath(...args)};
    if(k==='moveTo'||k==='lineTo')return(...args)=>{points.push(point(args[0],args[1]));return o[k](...args)};
    if(k==='fill'||k==='stroke')return(...args)=>{phasePaths[phase].push({kind:k,style:k==='fill'?typeof o.fillStyle==='string'?o.fillStyle:'gradient':o.strokeStyle,points:points.map(x=>x.slice())});return o[k](...args)};
    const value=o[k];return typeof value==='function'?value.bind(o):value
   },set(o,k,v){o[k]=v;return true}});
   const coach=style==='公交'||style==='大巴',size=coach?module.transitSize[style]:null;
   module.beams(proxy,0,0,actualYaw,coach?[size[0]/2,size[1]/2]:style,beam,pitch);
   phase='body';
   if(coach)module.transitVehicle(proxy,0,0,actualYaw,style,'#317865',0,{lowBeam:beam!=='off',stopped:true,spin:0});
   else module.automobile(proxy,0,0,actualYaw,'#2468b6',false,style,{beam,pitch,spin:0});
   const lens=phasePaths.body.filter(p=>coach?p.kind==='stroke'&&p.style==='#fffff2'&&p.points.length===2:p.kind==='fill'&&p.style==='#ffffeb'&&p.points.length===4).map(p=>({area:coach?dist(p.points[0],p.points[1]):area(p.points),segment:coach?p.points:[mid(p.points[0],p.points[3]),mid(p.points[1],p.points[2])],points:p.points}));
   const cones=phasePaths.beam.filter(p=>p.kind==='fill'&&p.style==='gradient'&&p.points.length===4).map(p=>[p.points[0],p.points[3]]);
   const errors=cones.map(v=>Math.min(...lens.map(l=>Math.max(...v.map(p=>distanceToSegment(p,...l.segment))))));
   const pixels=ctx.getImageData(0,0,900,700).data;
   let bright=0;if(!coach)for(let i=0;i<pixels.length;i+=4)if(pixels[i]===255&&pixels[i+1]===255&&pixels[i+2]===235&&pixels[i+3]===255)bright++;
   if(show){const figure=document.createElement('figure'),caption=document.createElement('figcaption');caption.textContent=label+' · lens area '+lens.map(x=>x.area.toFixed(2)).join('/')+' · bright pixels '+bright+' · cone offset '+errors.map(x=>x.toFixed(3)).join('/');figure.append(caption,canvas);document.querySelector('#grid').append(figure)}
   return {lensCount:lens.length,areas:lens.map(x=>x.area),coneCount:cones.length,maxOffset:Math.max(0,...errors),bright};
  }
  const beforeExample=render(old,'v-bean',0,false,Math.PI/2,'low',true,'R838 原始 · 豆苗双座');
  const afterExample=render(candidate,'v-bean',0,false,Math.PI/2,'low',true,'修复 · 豆苗双座');
  const oldCompact=render(old,'compact',Math.PI/4,false,Math.PI/2,'high',true,'R838 原始 · 紧凑轿车');
  const newCompact=render(candidate,'compact',Math.PI/4,false,Math.PI/2,'high',true,'修复 · 紧凑轿车');
  const cases=[];
  for(const style of ['v-bean','v-nest','v-puff','compact','sedan','suv','wagon','van','truck','v-city','v-coach','公交','大巴']){
   for(const [orbit,flat,face,pitch]of [[0,false,Math.PI/2,undefined],[Math.PI/4,false,Math.PI/2,undefined],[-Math.PI/2,false,.62*Math.PI,undefined],[Math.PI/8,true,.44*Math.PI,undefined],[0,false,.4*Math.PI,.62]]){
    for(const beam of ['low','high']){
     if((style==='公交'||style==='大巴')&&pitch!==undefined)continue; // route coaches use their own unchanged .43 body pitch
     const a=render(old,style,orbit,flat,face,beam,false,'',pitch),b=render(candidate,style,orbit,flat,face,beam,false,'',pitch);
     cases.push({style,orbit,flat,face,beam,old:a,new:b});
    }
   }
  }
  const off=render(candidate,'v-bean',0,false,Math.PI/2,'off');
  return {browser:navigator.userAgent,beforeExample,afterExample,oldCompact,newCompact,cases,off};
 },{oldURL,newURL});
 assert.deepEqual(errors,[]);assert.equal(network,0);
 assert.equal(result.beforeExample.lensCount,2);assert.equal(result.beforeExample.coneCount,2);
 assert.ok(result.beforeExample.areas.every(x=>x<1e-6)&&result.beforeExample.maxOffset>.5&&result.beforeExample.bright===0,JSON.stringify(result.beforeExample));
 assert.ok(result.afterExample.areas.every(x=>x>1)&&result.afterExample.maxOffset<.001&&result.afterExample.bright>0,JSON.stringify(result.afterExample));
 assert.equal(result.off.coneCount,0);
 for(const q of result.cases){if(q.style==='公交'||q.style==='大巴'){assert.ok(q.new.lensCount>=2&&q.new.lensCount%2===0);assert.equal(q.new.lensCount,q.old.lensCount,JSON.stringify(q))}else assert.equal(q.new.lensCount,2,JSON.stringify(q));assert.equal(q.new.coneCount,2,JSON.stringify(q));assert.ok(q.new.areas.every(x=>x>0)&&q.new.maxOffset<.001,JSON.stringify(q));if(['sedan','suv','wagon','van','truck','v-city','v-coach','公交','大巴'].includes(q.style))assert.deepEqual(q.new,q.old,JSON.stringify(q))}
 if(screenshotPath)await page.screenshot({path:screenshotPath,fullPage:true});
 await context.close();
 const report={beforeSHA:sha(before),afterSHA:sha(after),browser:result.browser,caseCount:result.cases.length,beforeExample:result.beforeExample,afterExample:result.afterExample,oldCompact:result.oldCompact,newCompact:result.newCompact,oldMaxOffset:Math.max(...result.cases.map(q=>q.old.maxOffset)),newMaxOffset:Math.max(...result.cases.map(q=>q.new.maxOffset)),unchangedWide:result.cases.filter(q=>['sedan','suv','wagon','van','truck','v-city','v-coach','公交','大巴'].includes(q.style)).length,offConeCount:result.off.coneCount,blockedNetwork:network,productionWrites:0};
 return report
 }finally{await browser.close()}
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
 const dir=process.env.XILE_R838_FIXTURE_DIR;if(!dir)throw Error('XILE_R838_FIXTURE_DIR exact public assets required');
 const files=Object.fromEntries(Object.keys(R838_VEHICLE_INPUTS).map(n=>[n,readFileSync(path.join(dir,n.slice(1)),'utf8')]));
 console.log(JSON.stringify(await runVehicleLensBrowser({files,chromiumExecutable:process.env.XILE_UI_BROWSER,screenshotPath:process.env.XILE_VEHICLE_LENS_SCREENSHOT}),null,2));
}
