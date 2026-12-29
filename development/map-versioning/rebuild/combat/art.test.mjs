import test from 'node:test';
import assert from 'node:assert/strict';
import {firearms,ammunition} from '../../../../site/city2d-gear-catalog.js';
import {applyHeldWeaponTransform,catalogMuzzle,drawCatalogWeapon,heldWeaponWorldMuzzle} from '../../../../site/city2d-weapon-art.js';
import {drawAmmoPack,illustratedModels} from '../../../../site/city2d-rebuild-weapon-detail.js';
function recorder(){
 const stack=[],ops=[];
 let m=[1,0,0,1,0,0],high=null;
 const loc=(x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];
 const f={
  ops,stack,loc,get local(){return high},
  save(){stack.push([...m])},restore(){assert.ok(stack.length);m=stack.pop()},
  translate(x,y){const p=loc(x,y);m[4]=p[0];m[5]=p[1]},
  rotate(a){const [u,v,s,t]=m,x=Math.cos(a),y=Math.sin(a);m.splice(0,4,u*x+s*y,v*x+t*y,-u*y+s*x,-v*y+t*x)},
  scale(x,y){m[0]*=x;m[1]*=x;m[2]*=y;m[3]*=y;if(!high)high=loc},
  createLinearGradient(){return {addColorStop(){}}}
 };
 for(const key of ['lineTo','beginPath','moveTo','arc','quadraticCurveTo','fill','stroke','closePath','fillRect','strokeRect']){
  f[key]=(...p)=>{
   if(!high&&p.length){const [u,v,s,t,x,y]=m;high=(a,b)=>[u*a+s*b+x,v*a+t*b+y]}
   assert.ok(p.every(Number.isFinite));
   ops.push([key,...p]);
  };
 }
 // Capture the actual drawing transform at the character's grip, including
 // hand flip, aim, kick, scale and translation, before drawing any strokes.
 f.scale=(x,y)=>{
  m[0]*=x;m[1]*=x;m[2]*=y;m[3]*=y;
  if(stack.length===1){const [u,v,s,t,l,k]=m;high=(a,b)=>[u*a+s*b+l,v*a+t*b+k]}
 };
 return f;
}
test('all catalog profiles have distinct silhouettes, finite drawing coordinates and balanced canvas saves',()=>{
 const keys=Object.keys(illustratedModels);
 assert.deepEqual([...keys].sort(),Object.keys(firearms).sort());
 const unique=new Set();
 for(const model of keys){
  const ctx=recorder();
  drawCatalogWeapon(ctx,{model},{preview:true});
  assert.equal(ctx.stack.length,0,model);assert.ok(ctx.ops.length>40,model);
  unique.add(JSON.stringify(ctx.ops));
 }
 assert.equal(unique.size,keys.length);
 for(const spec of Object.values(ammunition)){
  const ctx=recorder();drawAmmoPack(ctx,spec);
  assert.equal(ctx.stack.length,0);assert.ok(ctx.ops.length>15);
 }
});
test('every model has aligned muzzle positions for both grips, oblique aim and recoil',()=>{
 for(const [model,art] of Object.entries(illustratedModels)){
  for(const angle of [null,0,-.67,Math.PI/2,2.64,-Math.PI]){
   for(const age of [0,55,120,160,1200])for(const face of [1,-1]){
    const ctx=recorder(),item={model},pos={x:103.8,y:62.4};
    ctx.translate(pos.x,pos.y);
    applyHeldWeaponTransform(ctx,{face,angle});
    const drawn=drawCatalogWeapon(ctx,item,{age});
    const [x,y]=ctx.local(art.nose,-1),fx=heldWeaponWorldMuzzle(pos,item,angle,face,age);
    assert.deepEqual(drawn.muzzle,catalogMuzzle(item,age));
    assert.ok(Math.hypot(fx.x-x,fx.y-y)<1e-8,model+' '+face+' '+angle+' '+age);
   }
  }
 }
});

