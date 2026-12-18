import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

// Reuse the exact paint branches with a neutral synthetic cue. No actions or save data.
const source=name=>readFileSync(new URL('../../site/'+name,import.meta.url),'utf8');
const art=source('city2d-armory-art.js'),overhead=source('city2d-armory-ui.js'),eye=source('city2d-perspective.js');
function cut(src,from,to){
 const a=src.indexOf(from),b=src.indexOf(to,a+from.length);
 assert.ok(a>=0&&b>a,from);
 return src.slice(a,b);
}
function block(src,prefix){
 const a=src.indexOf(prefix);
 assert.ok(a>=0,prefix);
 for(let i=a+prefix.lastIndexOf('{'),depth=0;i<src.length;i++){
  if(src[i]==='{')depth++;
  if(src[i]==='}'&&--depth===0)return src.slice(a,i+1);
 }
 throw Error('Unbalanced paint branch');
}
const mql={matches:false};
const {displayFxReducedMotion,drawImpact}=Function('globalThis',
 cut(art,'let motionPreference;','export function displayPigment').replace('export function','function')+
 cut(art,'const impactStyles={','// The same original silhouettes').replace('export function','function')+
 '\nreturn {displayFxReducedMotion,drawImpact};'
)({matchMedia:query=>{assert.equal(query,'(prefers-reduced-motion: reduce)');return mql}});
const surface={
 overhead:Function('ctx','drawImpact','age',"const impact=Object.freeze({kind:'stone',x:0,y:0});const stand=()=>{};\n"+
  cut(overhead,'if(!impact||age<65||age>600)return;','\n }\n function finishFrame')),
 eye:Function('ctx','drawImpact','age',"const shot=Object.freeze({age,impact:{kind:'stone'}}),w=1,horizon=1;\n"+
  block(eye,'if(shot?.impact&&shot.age>80&&shot.age<610){'))
};
const glowFixture=body=>Function('ctx','displayFxReducedMotion','drawMuzzleFlash','drawDisplayResidue','age',
 'const shot=Object.freeze({age,displayResidue:true}),item={},displayResidueMs=800;let activeMuzzle=false;\n'+
 'const sidearmMuzzle=()=>[0,0],camera=()=>0,plan=()=>[0,0],volume={nose:0},size=100;\n'+body);
const glow={
 overhead:glowFixture(block(overhead,'if(shot&&age>=0&&(age<230||shot.displayResidue&&age<displayResidueMs)){')+
  '\nreturn activeMuzzle;'),
 eye:glowFixture(block(eye,'if(shot&&age>=0&&(age<225||shot.displayResidue&&age<displayResidueMs)){'))
};
const telemetry=eye.match(/canvas\.dataset\.flash=(.*);/)?.[1];
assert.ok(telemetry);
const eyeFlash=Function('shot','displayFxReducedMotion','return '+telemetry);
function makeCtx(){
 let painted=0,peak=0;
 const save=[];
 const data={globalAlpha:1,save(){save.push(this.globalAlpha)},restore(){this.globalAlpha=save.pop()}};
 const record=()=>{if(data.globalAlpha>0){painted++;peak=Math.max(peak,data.globalAlpha)}};
 const ctx=new Proxy(data,{get:(target,key)=>key in target?target[key]:()=>{}});
 return {ctx,record,painted:()=>painted,peak:()=>peak};
}
function samples(fx){
 const collected={frames:0,calls:0,peak:0,residueFrames:0,flagFrames:0};
 for(let i=0;i<=60;i++){
  const age=i*1000/60,{ctx,record,painted,peak}=makeCtx();
  let residue=false;
  const flag=fx(ctx,record,age,(_ctx,_value,settings)=>{
   assert.equal(settings.reduced,mql.matches);
   residue=true; // stationary reduced residue remains delegated to the existing painter
  });
  collected.frames+=Number(painted()>0);collected.calls+=painted();collected.peak=Math.max(peak(),collected.peak);
  collected.residueFrames+=Number(residue);collected.flagFrames+=Number(!!flag);
 }
 return collected;
}
function profile(reduced){
 mql.matches=reduced;
 const surfaceCount=Object.fromEntries(Object.entries(surface).map(([view,paint])=>
  [view,samples((ctx,record,age)=>paint(ctx,(c,kind,at)=>{assert.equal(kind,'stone');c.stroke=record;c.fill=record;drawImpact(c,kind,at)},age))]));
 const glowCount=Object.fromEntries(Object.entries(glow).map(([view,paint])=>[view,samples((ctx,record,age,residue)=>{
  const flag=paint(ctx,displayFxReducedMotion,record,residue,age);
  return view==='eye'?eyeFlash({age},displayFxReducedMotion)==='true':flag;
 })]));
 return {surface:surfaceCount,glow:glowCount};
}
test('normal preference keeps neutral surface and short glow drawing in both views',()=>{
 const v=profile(false);
 assert.deepEqual([v.surface.overhead.frames,v.surface.eye.frames],[33,32]);
 assert.deepEqual([v.surface.overhead.calls,v.surface.eye.calls],[264,256]);
 for(const mode of Object.values(v.glow))
  assert.deepEqual(mode,{frames:14,calls:14,peak:1,residueFrames:48,flagFrames:14});
});
test('reduced preference draws zero quick-glow and neutral expansion frames in both views',()=>{
 const v=profile(true);
 for(const mode of Object.values(v.surface))
  assert.deepEqual(mode,{frames:0,calls:0,peak:0,residueFrames:0,flagFrames:0});
 for(const mode of Object.values(v.glow))
  assert.deepEqual(mode,{frames:0,calls:0,peak:0,residueFrames:48,flagFrames:0});
});
