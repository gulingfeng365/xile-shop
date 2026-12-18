// New composition-only guard for R120: a normal backpack receipt must not
// stop or replace the existing walking segment. All state below is synthetic.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {journeyGuide,pocketModalOpen,walkingOverlaySuspends} from '../site/city2d-journey-guide.js';

const pack=readFileSync(new URL('../site/city2d-pocket.js',import.meta.url),'utf8');
const part=(start,end)=>{
 const i=pack.indexOf(start),j=pack.indexOf(end,i+start.length);
 assert.ok(i>=0&&j>i,start);return pack.slice(i,j)
};
const save=part(' async function save(command',' async function select(');
const ordinaryRow=part("   const action=make(equipment,'button',q.packed?",'   if(canManage&&!q.tool');

test('R120 keeps the same walking segment through a backpack receipt and Finder pause',async()=>{
 const inventory={open:false},travel={open:false};
 const lookup=id=>({inventory,travel})[id];
 let started=0,stopped=0,cleared=0,checks=0,rendered=0,reply,count=0;
 const segment=[{x:8,y:2},{x:16,y:4}],views=[];
 const guide=journeyGuide({
  atPlatform:()=>{checks++;return false},canWalk:()=>!travel.open,
  currentPosition:()=>[0,0],startWalk:()=>{started++;return segment},
  walkActive:walk=>walk===segment,stopWalk:()=>{stopped++},
  setMarker(){},clearMarker(){cleared++},publish:state=>views.push(state),
  suspended:()=>walkingOverlaySuspends(lookup,false),
  arrivalHeld:mode=>mode!=='步行'&&pocketModalOpen(lookup)
 });
 const point={x:16,y:4};
 assert.equal(guide.start({name:'合成地点',point},'步行',point),true);
 inventory.open=true;guide.tick();assert.equal(checks,2,'backpack did not suspend this walking leg');
 const local=new Function('dialog','virtual',`
  const q={firm:11,ticket:4,tool:'camera',packed:true},state=()=>({paused:false,me:{carried:q}});
  const roleScope='a'.repeat(64),officialIdentity=()=>roleScope,ordinaryLoanActionScope=officialIdentity;
  const free=()=>true,make=()=>({isConnected:true}),equipment={},canManage=true,localEnabled=true;
  const tell=()=>{},notice=()=>{},renderMapBag=virtual.render,
   set=()=>{throw Error('old row attempted to clear the hand or close the backpack')};
  let saving=false,key='';
  // The normal map callback projects the accepted hand before save returns.
  const post=async command=>{const result=await virtual.post(command);if(result?.me)key='camera';return result};
  ${save}${ordinaryRow}
  return action.onclick;
 `)(inventory,{
  post(cmd){assert.equal(cmd.type,'packObject');count++;return new Promise(done=>{reply=done})},
  render(){assert.equal(inventory.open,true);rendered++}
 });
 const pending=local();
 assert.equal(count,1);
 reply({me:{history:['模拟的普通领用回执']}});
 await pending;
 assert.equal(rendered,1);assert.equal(inventory.open,true);
 guide.tick();assert.equal(checks,3);
 assert.equal(stopped,0);assert.equal(cleared,0);assert.equal(started,1);
 inventory.open=false;travel.open=true;
 guide.tick();assert.equal(checks,3,'Finder uses the R120 pause without cancelling the segment');
 travel.open=false;
 guide.tick();assert.equal(checks,4);
 assert.equal(started,1);assert.equal(stopped,0);assert.equal(cleared,0);
 assert.deepEqual(views.map(v=>v?.state),['walking']);
});
