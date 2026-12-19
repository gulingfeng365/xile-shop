// Replays current code of the original map aid controls; application callbacks are mocked,
// never sent to an actual backend. The source with exact deployment hash is optional.
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {SourceTextModule} from 'node:vm';
const meta=JSON.parse(await readFile(new URL('./r136-nearby-game-aid-visit-preflight.json',import.meta.url),'utf8'));
const sha256=x=>createHash('sha256').update(x).digest('hex');
const edit=(s,hs,reverse=false)=>{for(const q of reverse?[...hs].reverse():hs){const a=reverse?q.after:q.before,b=reverse?q.before:q.after;if(s.split(a).length!==2)throw Error("non-unique "+q.line);s=s.replace(a,b)}return s;};

const scenarioList=[
 {name:'same visible, confirmed ordinary visit keeps one original action and its actual receipt',
  async check(u){const p=u.start();await u.pressAgain();u.respond();await p;
    u.must(u.calls.length===1&&u.calls[0].number===102&&u.calls[0].help==='aid','original click exactly once');
    u.must(u.words.at(-1)==='实际合成回执'&&u.done().includes('aid'),'same-visit receipt missing')}},
 {name:'leaving visible game scene suppresses the pending receipt without a second request',
  async check(u){const p=u.start();u.moveAway();u.tell('新地点提示');u.respond();await p;
    u.must(u.dismissed()&&u.calls.length===1,'left scene or original request was changed');
    u.must(u.words.at(-1)==='新地点提示','late receipt overwrote the new location after leaving')}},
 {name:'first event receipt cannot enter replacement scene or copy flags from replacement entry',
  async check(u){const p=u.start();u.replace();u.tell('新现场提示');u.respond([{number:102,aid:true},{number:208,team:true}]);await p;
    u.must(!u.dismissed()&&u.id()==='208'&&u.calls.length===1,'replacement scene not independently visible');
    u.must(u.done()===''&&u.words.at(-1)==='新现场提示','late A applied an unrelated B entry or notice')}},
 {name:'discontinuity is not undone by walking back to the same game event; a new explicit click may retry',
  async check(u){const p=u.start();u.moveAway();u.enter();u.tell('重新走到现场');u.respond();await p;
    u.must(u.calls.length===1&&!u.dismissed(),'same event re-entry control lost');
    u.must(u.words.at(-1)==='重新走到现场'&&u.done()==='','old visit leaked into the return');
    const q=u.start();u.respond();await q;u.must(u.calls.length===2&&u.words.at(-1)==='实际合成回执','explicit retry does not work')}},
 {name:'current character changes while a successful reply is pending',
  async check(u){const p=u.start();u.changeRole();u.tell('新角色提示');u.respond();await p;
    u.must(u.calls.length===1&&u.words.at(-1)==='新角色提示'&&u.done()==='','unverified or different role received old notice')}},
 {name:'page no longer visible also suppresses late display when no additional render ran',
  async check(u){const p=u.start();u.hide();u.tell('切换视图');u.respond();await p;
    u.must(u.calls.length===1&&u.words.at(-1)==='切换视图'&&u.done()==='','hidden tab emitted stale notice')}},
 {name:'same visible visit still displays a real denial and can retry explicitly',
  async check(u){const p=u.start();u.reject();await p;
    u.must(u.words.at(-1)==='原游戏请求未获确认'&&u.done()==='','failure became a successful receipt');
    u.enter();const q=u.start();u.respond();await q;u.must(u.calls.length===2,'explicit retry blocked')}},
 {name:'valid scene remains current when its buttons naturally disappear after accepted read',
  async check(u){const p=u.start();u.enter(true);u.must(u.dismissed(),'fixture requires both choices disappear');
    u.respond([{number:102,aid:true,team:true}]);await p;
    u.must(u.calls.length===1&&u.words.at(-1)==='实际合成回执','valid result was incorrectly suppressed by button visibility')}},
 {name:'ordinary legacy playground is unchanged and does not depend on a formal scope',
  data:{formal:false,role:null},
  async check(u){const q=u.start();u.respond();await q;
    u.must(u.calls.length===1&&u.words.at(-1)==='实际合成回执','non-production game was made dependent on formal identity')}}
];
function modulePart(s){
 const start=s.indexOf('let nearbyPerson,helping=false;'),end=s.indexOf("const helper=errands($('errand')",start);
 if(start<0||end<0)throw Error('real controller bounds');
 return s.slice(start,end);
}
function exactFixture(source,{formal=true,role='fixture-current-character'}={}){
 const A=102,B=208,document={hidden:false};
 const words=[],calls=[],pending=[],player={x:0,role,paused:false,rejected:false};
 const fakeButton=help=>({dataset:{help},hidden:false,disabled:false});
 const assist={dataset:{},hidden:true,children:[fakeButton('aid'),fakeButton('team')]};
 const tell=s=>words.push(s);
 const society={
  compete(command){calls.push(command);return new Promise(r=>pending.push(r))},
  visualReturnScope:()=>player.role,
  sessionRejected:()=>player.rejected,
  sceneTime:()=>10,
 };
 const world=new Function('$','tell','society','document','world63OwnerPlay','player',[
   'let x=0,y=0,car=false,cab=false;const indoor=()=>false,paused=()=>player.paused;',
   modulePart(source),'return {nearbyAid,walk(next){x=next}};'
 ].join('\n'))(()=>assist,tell,society,document,formal,player);
 const scene=(p,number,finished)=>({tram:true,x:p,y:0,e:{number,stage:'driving',start:0,aid:finished,team:finished}});
 const enter=(finished=false)=>{world.walk(0);world.nearbyAid([scene(20,A,finished)])};
 const replace=()=>{world.walk(900);world.nearbyAid([scene(20,A,false),scene(920,B,false)])};
 const moveAway=()=>{world.walk(900);world.nearbyAid([scene(20,A,false)])};
 const aid=assist.children[0];
 enter();
 return {words,calls,tell,moveAway,replace,enter,done:()=>assist.dataset.done,
  id:()=>String(assist.dataset.number),dismissed:()=>assist.hidden,
  start:()=>aid.onclick(),pressAgain:()=>aid.onclick(),
  changeRole:()=>{player.role='fixture-other-character'},hide:()=>{document.hidden=true},
  respond(streetAlerts=[{number:A,aid:true}]){pending.shift()({me:{history:['实际合成回执']},streetAlerts})},
  reject(){pending.shift()({error:'原游戏请求未获确认'})},
  must(b,m){if(!b)throw Error(m)}
 };
}
async function runSource(source){
 const checks=[];
 for(const s of scenarioList){try{await s.check(exactFixture(source,s.data));checks.push({name:s.name,ok:true})}
 catch(e){checks.push({name:s.name,ok:false,reason:String(e?.message??e)})}}
 return checks;
}
test('map development source: exact controller cancels only late display, 9 original-entry scenarios', async()=>{
 const s=await readFile(new URL('../../site/city2d.js',import.meta.url),'utf8');
 new SourceTextModule(s);
 assert.equal(edit(edit(s,meta.output.hunks,true),meta.output.hunks),s);
 assert.deepEqual(await runSource(s),meta.replication.candidate);
});
const localExact=process.env.XILE_EXACT_R136_WORKER;
test('live-byte exact R136 map, original and candidate expectation, reversible byte identity', {skip:!localExact}, async()=>{
 const worker=await readFile(localExact);
 assert.equal(sha256(worker),meta.baseline.workerSha256);
 const embedded=worker.toString('utf8').match(/"\/city2d\.js"\s*:\s*"([A-Za-z0-9+/=]+)"/);
 assert.ok(embedded);
 const source=gunzipSync(Buffer.from(embedded[1],'base64')).toString('utf8');
 assert.equal(sha256(source),meta.input.sha256);
 assert.ok(source.includes('  nearbyAid(scenes);'));
 const revision=edit(source,meta.output.hunks);
 new SourceTextModule(revision);
 assert.equal(sha256(revision),meta.output.sha256);
 assert.equal(edit(revision,meta.output.hunks,true),source);
 assert.deepEqual(await runSource(source),meta.replication.original);
 assert.deepEqual(await runSource(revision),meta.replication.candidate);
});
