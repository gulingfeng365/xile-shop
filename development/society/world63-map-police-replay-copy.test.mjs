import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {create,act} from './model.mjs';
import {guest,sandbox} from './preview.mjs';
import {readState,writeState} from './storage.mjs';
import {world63OwnerEntry} from './world63-owner-entry.mjs';

const source=readFileSync(new URL('../../site/city2d-everyday.js',import.meta.url),'utf8');
const before='    modal.close();tell(response.me.history[0]);';
const after="    const callReplay=response.replay===true&&action.command?.type==='legal'&&action.command.op==='call';\n    modal.close();tell(callReplay?'已收到回执，请到游戏接警台核对。':response.me.history[0]);";
assert.equal(source.split(after).length,2,'test the real fixed game asset');
const baseline=source.replace(after,before);
const safe='已收到回执，请到游戏接警台核对。';
const separateLabel='已受理，警员出勤';
const gameCall={type:'legal',op:'call',kind:'help'};

function mapAction(source,command,post){
 const start='  const pairActions=[];\n  for(const action of sceneActions?.(';
 const end="  if(group.contest==='conflict'){";
 assert.equal(source.split(start).length,2);
 const i=source.indexOf(start),j=source.indexOf(end,i+start.length);
 assert.ok(j>i);
 const factory=new Function('f',
  'const {command,post}=f, notices=[];const modal={open:true,close(){this.open=false}},body={};\n'+
  'const groups=[0,1,2,3,4],group=2,selected=null;\n'+
  'const sceneActions=kind=>{if(kind!=="scene")throw Error("wrong map menu");return [{command,label:"游戏内场景动作"}]};\n'+
  'const choices={nodes:[],append(x){this.nodes.push(x)},contains(x){return this.nodes.includes(x)}};\n'+
  'const button=(label,click)=>({label,click(){return click({currentTarget:this})}}),tell=s=>notices.push(s);\n'+
  source.slice(i,j)+
  'return {choices,modal,body,notices};'
 );
 return factory({command,post})
}

test('a real in-process official-shape replay carries other history, but the actual map completion displays a neutral receipt',async()=>{
 const worldAt=1700000000000,env=sandbox();
 try{
  const {db,XILE_DB}=env;
  Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
   WORLD_CLOCK:{fetch:()=>Response.json({worldMs:worldAt,motionMs:1900,rate:1.5,paused:false,
    protocol:'world63-dual-phase-v1',revision:3})}});
  const u=await guest(db),world=create(worldAt);
  act(world,u.id,{type:'stride',run:false});
  const initial=XILE_DB.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(
   '','national-initial-world.formal.v1','initial-national-world',0,1,worldAt-20_000);
  await XILE_DB.batch([initial,...writeState(XILE_DB,world,1)]);
  const origin='https://map-game-call-replay.invalid',route='/api/world/world63/society',app=world63OwnerEntry({});
  const request='fixture-game-call-same-key';
  const send=async(body,feed=false)=>{
   const r=await app.fetch(new Request(origin+route+(feed?'?feed=police':''),{
    headers:{Origin:origin,Cookie:'__Host-xile_session='+u.token,'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},
    ...(body?{method:'POST',body:JSON.stringify(body)}:{})
   }),env);
   assert.equal(r.status,200);
   return r.json()
  };
  const {me,replay}=await send({...gameCall,request});assert.equal(replay,false);
  assert.match(me.history[0],/已记录/);
  assert.equal((await send(null,true)).call.status,'awaiting-review');
  const original=await readState(XILE_DB);
  // Transport is imagined to drop the first reply. An unrelated same-account
  // action in a second session has since changed the current history heading.
  // Inject only this pre-existing status string, not a case, dispatch or call.
  original.state.people[u.id].history.unshift(separateLabel);
  await XILE_DB.batch(writeState(XILE_DB,original.state,original.version+1,original.previous));
  const repeated=await send({...gameCall,request});
  assert.equal(repeated.replay,true);
  assert.equal(repeated.me.history[0],separateLabel);
  for(const [map,wanted] of [[baseline,separateLabel],[source,safe]]){
   const shown=mapAction(map,gameCall,async a=>{assert.deepEqual(a,gameCall);return repeated});
   await shown.choices.nodes[0].click();
   assert.equal(shown.modal.open,false);
   assert.deepEqual(shown.notices,[wanted]);
  }
  const receipt=(await send(null,true)).call;
  assert.equal(receipt.status,'awaiting-review');
  assert.equal(db.prepare('SELECT COUNT(*) n FROM society_receipts WHERE actor=? AND request_id=?').get(u.id,request).n,1);
 }finally{env.db.close()}
});

test('fresh game call and already distinct scene result keep their own existing labels',async()=>{
 const fresh='游戏接警台已记录，待核实现场。';
 for(const [cmd,replay,label] of [[gameCall,false,fresh],
  [{type:'legal',op:'report',number:1},true,separateLabel]]){
  const shown=mapAction(source,cmd,async()=>({replay,me:{history:[label]}}));
  await shown.choices.nodes[0].click();
  assert.deepEqual(shown.notices,[label]);
  assert.equal(shown.modal.open,false);
 }
});

test('no successful response means no receipt wording, exactly as before',async()=>{
 const error='游戏回执暂不可用';
 const shown=mapAction(source,gameCall,async()=>({error,replay:true}));
 await shown.choices.nodes[0].click();
 assert.equal(shown.body.textContent,error);
 assert.equal(shown.modal.open,true);
 assert.equal(shown.choices.nodes[0].disabled,false);
 assert.deepEqual(shown.notices,[]);
});
