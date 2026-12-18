import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const onlyJS=s=>s.replace(/^import .*;\n/mg,'').replace(/^export /mg,'');
function fields(path,exports,params={}){
 return new Function(...Object.keys(params),onlyJS(source(path))+'\nreturn { '+exports+' }')(...Object.values(params))
}
const nation=source('site/city2d-nation-data.js').match(/^export const seats=(.+);$/m)[1];
const {placeBlock,blockKey,pixelsPerKm,kilometres,streetTop}=fields('site/city2d-grid.js','placeBlock,blockKey,pixelsPerKm,kilometres,streetTop',{seats:JSON.parse(nation),document:{documentElement:{dataset:{nation:'63'}}}});
const {makeAlignment}=fields('site/city2d-alignment.js','makeAlignment',{km:pixelsPerKm});
const hubs=source('site/city2d-hubs.js').split('\n');
const catalog=onlyJS(hubs.slice(16,20).join('\n')+'\nconst connections=[];\n'+hubs.slice(63,67).join('\n')+
 '\n'+hubs.slice(90,106).join('\n'));
const {connections,terminals,ordinaryRailGate}=new Function('placeBlock','makeAlignment','kilometres','width','originY','national',
 catalog+'\nreturn {connections,terminals,ordinaryRailGate}')(placeBlock,makeAlignment,kilometres,840,streetTop,true);
const rail=fields('site/city2d-rail-resume.js','railMotionProtocol,railwayPassage,legacyRailArrival');
const {metro2Gate}=new Function(onlyJS(source('site/city2d-corridors.js').match(/^export const metro2Gate=.*;$/m)[0])+'\nreturn {metro2Gate}')();
const life=fields('development/society/world63-life-policy.mjs','continuationBlocked,continuationBlockedMessage,world63LifePolicy,world63LifeSnapshot,world63LifeUnchanged');
const scope=fields('development/society/world63-visual-return.mjs','world63VisualReturnScope',life);
const {railAction}=fields('development/society/rail-life.mjs','railAction',{...rail,connections,terminals,ordinaryRailGate,
 blockKey,metro2Gate,habits:{tobacco:{limit:5}},passTime:()=>{},habitView:()=>({mood:100}),profile:()=>({impulse:0}),statute:()=>({enabled:false})});
const guard=fields('development/society/rail-native-role-binding.mjs','freshOfficialRailJourneyBinding',{connections,...rail});
const boundary=fields('development/society/world63-boundary.mjs','existingWorld63,validWorld63');
const storage=fields('development/society/storage.mjs','readState,writeState');
const worker=source('development/society/worker.mjs');
const start='export async function processWorld(',end='\nexport default {';
const actLine='    delta=act(s,user,command,(actor,amount,offer)=>{payout={actor,amount,offer}},at,peers,lifeRule,clock,railBoardReceipt,env[existingWorld63]===true);';
assert.equal(worker.split(actLine).length,2,'candidate must be applied to the unique existing board write boundary');
const body=onlyJS(worker.slice(worker.indexOf(start),worker.indexOf(end))).replace(actLine,
 `    const formalRailBoard=env[existingWorld63]===true&&command.type==='railLife'&&command.op==='board';
    const previousRailJourney=formalRailBoard?(s.people[user]?.railJourney??null):undefined;
${actLine}
    if(formalRailBoard){
     const role=s.people[user];
     const worldScope=await world63VisualReturnScope(db,user,role);
     const binding=freshOfficialRailJourneyBinding({formal:true,role,previous:previousRailJourney,action:command,worldScope});
     if(binding)Object.assign(role.railJourney,binding)
    }`);
const compiled={...life,...scope,...guard,...boundary,...storage,RuleError:class RuleError extends Error{},advance:()=>false,
 readClock:env=>env.clock,trafficClockProjection:c=>c,view:(s,user)=>({me:s.people[user],associations:{groups:[]}}),
 // The unrelated full society scheduler is not involved; railAction is the original implementation.
 act:(s,user,a,payout,spot,peers,lifeRule,clock,receipt)=>railAction(s,s.people[user],a,(ok,msg)=>{if(!ok)throw Error(msg)},spot,clock,receipt)[0]};
const processWorld=new Function(...Object.keys(compiled),body+'\nreturn processWorld')(...Object.values(compiled));

const legacy={id:'old-ride',line:'G101',from:'云埠东站',to:'喜乐西站',generation:4,motionProtocol:rail.railMotionProtocol,departMotion:500,arriveMotion:40500};
function fixture({previous,withCid=true,abort=false,badGate=false}={}){
 const db=new DatabaseSync(':memory:');
 db.exec('CREATE TABLE users(id PRIMARY KEY,balance INTEGER NOT NULL)');
 db.exec(source('database/migrations/youdan-bank.sql'));
 db.exec(source('database/migrations/city2d-society.sql'));
 const stmt=(sql,...args)=>db.prepare(sql).run(...args);
 const head={format:2,now:4000,tick:4000},role={generation:4,bag:{lamp:1},wallet:173,...(withCid?{cid:'synthetic-role-4'}:{}),...(previous?{railJourney:previous}:{})};
 stmt('INSERT INTO users VALUES(?,?)','qa-rail',173);
 stmt('INSERT INTO bank_accounts VALUES(?,?,?,?,?)','qa-rail',800,'synthetic-bank-token',0,'2000-01-01');
 for(let i=0;i<63*12;i++)stmt('INSERT INTO society_entities VALUES(?,?,?,?)','firms',String(i),2,JSON.stringify({city:Math.floor(i/12),sector:i%12}));
 stmt('INSERT INTO society_entities VALUES(?,?,?,?)','people','qa-rail',2,JSON.stringify(role));
 stmt('INSERT INTO society_world VALUES(1,1,?)',JSON.stringify(head));
 stmt('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)','','national-initial-world.formal.v2','initial-national-world',0,2,4000);
 stmt('UPDATE society_world SET version=2 WHERE singleton=1');
 const [station]=terminals;
 stmt('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)','qa-rail','qa-alias','metro-'+blockKey(station.i,station.j)+':1',metro2Gate.x+(badGate?80:0),metro2Gate.y,0,Date.now());
 const adapter={prepare(sql){const bind=(...args)=>{const s=db.prepare(sql);return {
  first:async()=>s.get(...args)??null,all:async()=>({results:s.all(...args)}),run:()=>s.run(...args)
 }};return {bind,...bind()}} ,async batch(items){db.exec('BEGIN');try{for(const i of items)i.run();if(abort)throw Error('synthetic batch abort');db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}};
 const clock={protocol:rail.railMotionProtocol,paused:false,motionMs:1000,worldMs:4001,rate:1.5};
 const env={XILE_DB:adapter,SOCIETY:'enabled',[boundary.existingWorld63]:true,clock};
 const cmd={type:'railLife',op:'board',request:'synthetic-board',line:'G101',from:'喜乐西站',to:'云埠东站',cid:'not-authority',worldScope:'b'.repeat(64)};
 return {call:()=>processWorld(env,'qa-rail',cmd),
  stored:()=>JSON.parse(db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id='qa-rail'").get().body),
  receipts:()=>db.prepare("SELECT request_id,delta FROM society_receipts WHERE actor='qa-rail'").all(),
  stamp:()=>db.prepare('SELECT version FROM society_world').get().version,
  balances:()=>[db.prepare('SELECT balance FROM users').get().balance,db.prepare('SELECT deposit FROM bank_accounts').get().deposit],
  expected:()=>scope.world63VisualReturnScope(adapter,'qa-rail',role)}
}
test('new rail board binds the persisted ride to the server CID and epoch, with one zero receipt and no replay write',async()=>{
 const f=fixture(); const before=f.stored();
 const res=await f.call();const saved=f.stored(),{railJourney,...rest}=saved;
 assert.deepEqual(rest,before); assert.equal(railJourney.cid,before.cid);
 assert.equal(railJourney.worldScope,await f.expected());
 assert.equal(railJourney.generation,before.generation); assert.deepEqual(res.me.railJourney,railJourney);
 assert.equal(f.stamp(),3);assert.deepEqual(f.balances(),[173,800]);
 assert.deepEqual(f.receipts().map(r=>[r.request_id,r.delta]),[['synthetic-board',0]]);
 assert.equal((await f.call()).replay,true);assert.equal(f.stamp(),3);assert.deepEqual(f.stored(),saved)
});
test('invalid physical gate and in-flight old records do not write or rebind',async()=>{
 for(const options of [{badGate:true},{previous:legacy}]){
  const f=fixture(options),before=f.stored();
  await assert.rejects(f.call(),options.badGate?/检票口/:/列车尚未到站/);
  assert.equal(f.stamp(),2);assert.deepEqual(f.stored(),before);assert.equal(f.receipts().length,0)
 }
});
test('missing native CID keeps old valid zero-fee boarding behavior without a display binding',async()=>{
 const f=fixture({withCid:false});await f.call();const j=f.stored().railJourney;
 assert.equal(j.id,'synthetic-board');assert.ok(!Object.hasOwn(j,'cid'));assert.ok(!Object.hasOwn(j,'worldScope'));
 assert.equal(f.receipts()[0].delta,0);assert.deepEqual(f.balances(),[173,800])
});
test('failed existing transaction rolls back both binding and receipt',async()=>{
 const f=fixture({abort:true}),before=f.stored();
 await assert.rejects(f.call(),/synthetic batch abort/);
 assert.deepEqual(f.stored(),before);assert.equal(f.stamp(),2);assert.equal(f.receipts().length,0);assert.deepEqual(f.balances(),[173,800])
});
