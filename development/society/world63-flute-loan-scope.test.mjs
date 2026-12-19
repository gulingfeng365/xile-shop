// Ordinary game flute only. The Worker runs in memory; tone is a counter,
// not microphone/speaker access, and role and loan changes are fictional.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';
import {cabinetTool} from '../../site/city2d-jobs.js';

const source=readFileSync(new URL('../../site/city2d-pocket.js',import.meta.url),'utf8');
function part(a,b){
 const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return source.slice(i,j)
}
const helper=source.includes(' function fluteLoanProof(')?part(' function fluteLoanProof(',' function paint('):'';
const controls=part(' function use(){',' function drag(')+helper,paint=part(' function paint(', ' return {paint,release,syncOwnerEquipment');
const reconcile=part('reconcile:q=>{',',enable:');
const dancing=source.split(',dancing:').at(-1)?.split('}\n')[0]?.trim();
assert.ok(dancing?.startsWith('()=>'));

function ui(frame){
 let view=frame,scope=view.visualReturnScope;
 const pad={hidden:true,firstElementChild:{style:{}}};
 const notes=[],cue=[];
 const context={official:true,officialIdentity:()=>scope,state:()=>view,localEnabled:true,allowed:()=>true,free:()=>true,
  document:{hidden:false},window:{},pad,score:{},canvas:{dataset:{}},cabinetTool,notebookKey:'owned-notebook',
  performance:{now:()=>350},notebook:{current:()=>false},tone:()=>notes.push('new note'),segment(){},sparks:[]};
 const paintCtx={save(){},restore(){},fillText:txt=>cue.push(txt)};
 const rig=new Function('f','with(f){let key="",held=false,pointer=null,aim=null,last=0,elapsed=0,emitted=0,celebrate=0,sequence=0,audio,shown=false,cutUntil=0,fluteLoan=null;'+
  'const reset=()=>{held=false;pointer=null;aim=null;elapsed=0;celebrate=0};'+controls+paint+
  'return {use,release,paint,'+reconcile+',dancing:'+dancing+'}}')(context);
 rig.reconcile(frame.me.carried);
 const advance=(start,end)=>{for(let t=start;t<=end;t+=60)rig.paint(paintCtx,t,50,40,true)};
 return {play:rig.use,release:rig.release,pose:rig.pose,dancing:rig.dancing,notes,cue,advance,
  update:f=>{view=f;scope=f.visualReturnScope;rig.reconcile(f.me.carried)}}
}

const now=1700000000000,origin='https://fictional-flute.invalid',api='/api/world/world63/society';
async function game(t){
 const env=sandbox(),{db,XILE_DB}=env;t.after(()=>db.close());
 const user=await guest(db),start=create(now);
 act(start,user.id,{type:'stride',run:false});
 Object.assign(start.people[user.id],{cid:'virtual-flute-older-life',generation:2});
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,motionMs:1900,rate:1.5,paused:false,protocol:'world63-dual-phase-v1',revision:3})}});
 await XILE_DB.batch([XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
  '','national-initial-world.formal.v1','initial-national-world',0,1,now-60_000),...writeState(XILE_DB,start,1)]);
 let digits=0;
 const app=world63OwnerEntry({});
 async function send(command,suffix=''){
  const res=await app.fetch(new Request(origin+api+suffix,{
   headers:{Origin:origin,Cookie:'__Host-xile_session='+user.token,'X-Xile-Map-Mode':'national-63','Content-Type':'application/json'},
   ...(command?{method:'POST',body:JSON.stringify(suffix?command:{...command,request:'fixture-flute-'+(++digits)})}:{})
  }),env);
  const answer=await res.json();assert.equal(res.status,200,answer.error);return answer
 }
 const counter=async(choice,ticket)=>{
  await send({room:'district-0-5:1',x:166,y:236},'/presence');
  return send({type:'counter',choice,firm:5,tool:'flute',...(ticket==null?{}:{ticket})})
 };
 const head=()=>readState(XILE_DB);
 return {send,counter,head,
  async secondArchivedLife(){
   // Seed an independently authenticated snapshot for the same fake account.
   // Do not enable or exercise the disabled formal continuation action.
   const {state,version}=await head();assert.equal(state.people[user.id].carried,undefined);
   state.people[user.id].generation=3;state.people[user.id].cid='virtual-flute-new-life';
   await XILE_DB.batch(writeState(XILE_DB,state,version+1))
  }
 }
}

for(const replaceLife of [false,true])test(replaceLife?
 'independently read same-account next-life loan does not emit from the older life’s held input':
 'two real returns/loans of the same ordinary tool cannot inherit a held button from an older ticket',async t=>{
 const g=await game(t),taken=await g.counter('borrowTool'),old=await g.send(),out=ui(old);
 assert.equal(taken.me.carried.ticket,old.me.carried.ticket);
 out.play();out.advance(16,196);assert.ok(out.notes.length>=1);
 assert.equal(out.pose().playing,true);
 await g.counter('returnTool',old.me.carried.ticket);
 if(replaceLife)await g.secondArchivedLife();
 await g.counter('borrowTool');
 const current=await g.send();
 assert.notEqual(current.me.carried.ticket,old.me.carried.ticket);
 if(replaceLife){
  assert.notEqual(current.me.cid,old.me.cid);
  assert.notEqual(current.visualReturnScope,old.visualReturnScope);
 }else assert.equal(current.visualReturnScope,old.visualReturnScope);
 const saved=await g.head();
 // The existing client can miss the intermediate return between two reads.
 out.update(current);
 out.notes.length=out.cue.length=0;out.advance(256,856);
 assert.deepEqual(out.notes,[],'earlier keyboard hold cannot start notes on the currently confirmed loan');
 assert.deepEqual(out.cue,[]);assert.equal(out.pose().playing,false);assert.equal(out.dancing(),false);
 out.play();out.advance(916,1036);assert.ok(out.notes.length>0,'a deliberate use of the current loan still plays');
 out.release();assert.equal(out.dancing(),true,'normal short tail for the current loan is unchanged');
 assert.deepEqual(await g.head(),saved,'showing and playing the toy never writes an asset, currency or role');
});

test('same confirmed role and unchanged cabinet ticket retain their existing held gesture',()=>{
 const frame={visualReturnScope:'valid-same-test-role',me:{carried:{firm:5,tool:'flute',ticket:17}}};
 const f=ui(frame);f.play();f.advance(16,196);const n=f.notes.length;assert.ok(n>0);
 f.update({...frame,me:{carried:{...frame.me.carried}}});f.advance(256,616);
 assert.equal(f.pose().playing,true);assert.ok(f.notes.length>n)
});