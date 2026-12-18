// Isolated canvas-command and analytic overlay-alpha audit, not pixels, phone FPS, or the player's actual weather.
// node tools/world63-daylight-fog-audit.test.mjs /path/to/verified-r134-assets-directory
import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
const base=process.argv[2].replace(/\/$/,'')+'/';const read=(name,hash)=>{const s=readFileSync(base+name+'.before','utf8');assert.equal(createHash('sha256').update(s).digest('hex'),hash);return s};
const art=read('city2d-art.js','38b0180f85144a3d2d43f5ba68cabe27b74021df9bcbaca775c67781cf0e9407');
const calendar=read('city2d-world-calendar.js','de981e53138260a5dd2defe84dfbbba9d4448a43117317af89f3f245b48bdfbf');
const main=read('city2d.js','a4d1aeffb815ffa0804b44e6e533c416c73b424dac63dbaceaae1018f0cb6856');
const weatherSource=art.match(/export function weatherLayer[\s\S]*?(?=\nexport function reliefPost)/)[0].replace('export ','');
const clockSource=calendar.slice(0,calendar.indexOf("export const rentalTerms")).split('\n').slice(1).join('\n').replaceAll('export ','');
const lightSource=main.match(/function lighting\(\)\{[\s\S]*?(?=\nfunction clockLabel\(\))/)[0];
const forecastServer=readFileSync(new URL('../development/society/weather.mjs',import.meta.url),'utf8');
const serverBlob=Buffer.from(forecastServer,'utf8');
assert.equal(createHash('sha1').update('blob '+serverBlob.length+'\0').update(serverBlob).digest('hex'),'4b825867ff4ae271079731350195182d285d1193');
const forecastSource=forecastServer.slice(forecastServer.indexOf('const threat='),forecastServer.indexOf('export function access')).replace('export function forecast','function forecast');
const {clock,lighting,skyLayer,forecast}=Function([clockSource,weatherSource,forecastSource,
"const clock=createWorldSceneClock(),world63OwnerPlay=true,world63ReadOnly=false,society={sceneHour:()=>clock.hour(0),sceneLightHour:()=>clock.preciseHour(0)};",lightSource,
"return {clock,lighting,skyLayer:weatherLayer,forecast}"].join('\n'))();
const city=1,point=[8932980,7697880],ticks=Array.from({length:200},(_,i)=>i).filter(t=>t%6===3);
const clear=ticks.find(t=>forecast(t,city).sky==='晴'),fog=ticks.find(t=>forecast(t,city).sky==='浓雾'),nightTick=clear+2;
const W=296,H=365,pts=[[148,183],[64,120],[230,251]];
const shift=4*3600000,epoch=Date.parse('1995-01-01T00:00:00.000+08:00');
function clockTo(tick,plus=0){
 clock.clear();const worldMs=tick*shift+plus,displayInstantMs=epoch+worldMs;
 const sample={worldMs,paused:true,rate:0,protocol:'world63-dual-phase-v1',motionMs:0,revision:1};
 const localIso=new Date(displayInstantMs+28800000).toISOString().replace('Z','+08:00');
 assert.ok(clock.observe(sample,{revision:'fixture',localIso,displayInstantMs},0));return clock.preciseHour(0)
}
const gradient=(...a)=>({a,stops:[],addColorStop(t,c){this.stops.push([t,c])}});
const parse=s=>[parseInt(s.slice(1,3),16),parseInt(s.slice(3,5),16),parseInt(s.slice(5,7),16),(s.length===9?parseInt(s.slice(7,9),16):255)/255];
function passes(tick,weatherTick=tick,plus=0){
 const h=clockTo(tick,plus),commands=[],ctx={fillStyle:null,save(){},restore(){},setTransform(){},createRadialGradient:gradient,
  fillRect(...rect){commands.push([this.fillStyle,rect])},beginPath(){},lineTo(){},moveTo(){},stroke(){}};
 const nightMix=lighting();assert.match(main,/if\(!indoor\(\)&&nightMix>0\)\{\s*ctx.save\(\);ctx.globalAlpha=nightMix;ctx.fillStyle='#1523548c'/);
 const sky=forecast(weatherTick,city).sky;skyLayer(ctx,sky,1000,W,H,1);
 const estimatedOverlayAlpha=pts.map(([x,y])=>{
  let alpha=1-(140/255)*nightMix;
  for(const [brush,[rx,ry,dw,dh]] of commands){
   if(x<rx||y<ry||x>rx+dw||y>ry+dh)continue;
   if(typeof brush==='string')alpha*=1-parse(brush)[3];
   else {const [u,v,inner,, ,outer]=brush.a;const q=Math.max(0,Math.min(1,(Math.hypot(x-u,y-v)-inner)/(outer-inner)));
   alpha*=1-parse(brush.stops[0][1])[3]*(1-q)}
  }return Math.round((1-alpha)*1000)/10;
 });
 return {tick,weatherTick,h,sky,nightMix,weatherPaints:commands.length,estimatedOverlayAlpha};
}
const a=passes(clear),b=passes(clear,fog),fogConsistent=passes(fog),n=passes(nightTick,nightTick,3600000);
assert.equal(a.h,12);assert.equal(b.h,12);assert.equal(fogConsistent.h,12);assert.equal(n.h,21);
assert.deepEqual(a.estimatedOverlayAlpha,[0,0,0]);assert.equal(a.weatherPaints,0);assert.equal(b.weatherPaints,9);assert.equal(b.nightMix,0);
assert.deepEqual(b.estimatedOverlayAlpha,fogConsistent.estimatedOverlayAlpha);
assert.ok(n.nightMix===1&&n.weatherPaints===0);
console.log(JSON.stringify({city,point,mapKeptFixed:true,canvas:[W,H],pts,a,b,fogConsistent,n}));
