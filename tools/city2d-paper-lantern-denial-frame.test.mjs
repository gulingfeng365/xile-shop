// Strictly synthetic painting and session flags, never a sign-in or a request.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=p=>readFileSync(new URL('../site/'+p,import.meta.url),'utf8');
const pocket=read('city2d-pocket.js'),map=read('city2d.js');
function slice(s,a,b){
 const i=s.indexOf(a),j=s.indexOf(b,i+a.length);
 assert.ok(i>=0&&j>i,'source anchor: '+a);
 return s.slice(i,j)
}
const shapes=slice(pocket,'function oval(','function tone(');
const painter=slice(pocket,' function paint(c,t,x,y,active){',' return {paint,release');
const flag=map.match(/^ lanternViewRejected:\(\)=>(.*),$/m)?.[1]??'false';
const signature=slice(map,' if(race)rally(t);',' helper.update(');
assert.match(map,/paint!==lastPaint/);
function fixture({tool='lantern',official=true,held=false}={}){
 const brush=new Proxy({ink:[],fillStyle:'',fill(){this.ink.push(this.fillStyle)},
  createRadialGradient(){this.ink.push('lamp-light');return {addColorStop(){}}}},
  {get:(o,k)=>k in o?o[k]:()=>{}});
 const model=new Function('brush','key','official','held',`
  const world63OwnerPlay=official;
  let sessionRejected=false,scope='fixture-role',last=0,elapsed=0,shown=false,cutUntil=0,paintCache=null,frames=0;
  let emitted=-1000,sequence=0,celebrate=0;
  const d={me:{carried:{tool:key,packed:false}}},state=()=>d,free=()=>true,notebookKey='owned-notebook';
  const pad={},score={},sparks=[],release=()=>{held=false},notebook=null;
  const society={sessionRejected:()=>sessionRejected,visualReturnScope:()=>scope};
  const gear={pose:()=>({item:key,playing:held})};
  const lanternViewRejected=()=>${flag};
  const x=10,y=20,phase=1,dir=1,locationId='street',nav='',zoom=1,yaw=0,cycleRide=null,race=false;
  const hour=()=>23,lighting=()=>.4;
  ${shapes}
  ${painter}
  return {
   loseScope(){scope=null},reject(){scope=null;sessionRejected=true},confirm(){scope='fixture-role';sessionRejected=false},
   draw(t,force=false){
    ${signature}
    if(force||paint!==paintCache){
     frames++;paintCache=paint;brush.ink.length=0;paintTool(brush,t,x,y,true)
    }
    return {frames,light:brush.ink.includes('lamp-light'),art:brush.ink.length,item:key,held}
   }
  };
  `.replace(/function paint\(c,t,x,y,active\)/,'function paintTool(c,t,x,y,active)'))(brush,tool,official,held);
 return model
}
test('explicit rejection repaints a previously static ordinary paper lantern without clearing its hold',()=>{
 const f=fixture({held:true});
 assert.equal(f.draw(100).light,true);
 f.reject();
 const denied=f.draw(150);
 assert.deepEqual(denied,{frames:2,light:false,art:0,item:'lantern',held:true});
 assert.equal(f.draw(180).frames,2,'no repeat repaint for the same denial');
 f.confirm();
 const renewed=f.draw(200);
 assert.equal(renewed.frames,3);
 assert.equal(renewed.light,true);
 assert.equal(renewed.item,'lantern');
});
test('temporary scope loss without an actual denial neither removes nor redraws the lantern',()=>{
 const f=fixture(),lit=f.draw(100);assert.ok(lit.light);
 f.loseScope();assert.deepEqual(f.draw(150),lit);
 assert.equal(f.draw(170,true).light,true);
});
test('other ordinary tools and the trial lamp do not inherit the official denial rule',()=>{
 const other=fixture({tool:'camera'});const trial=fixture({official:false});
 assert.ok(other.draw(100).art>0);assert.equal(trial.draw(100).light,true);
 other.reject();trial.reject();
 assert.equal(other.draw(150).frames,1);
 assert.equal(other.draw(160,true).art>0,true);
 assert.equal(trial.draw(150).frames,1);
 assert.equal(trial.draw(160,true).light,true);
});
