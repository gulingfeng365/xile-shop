import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {addCombat,removeCombat} from './combat-bridge.mjs';
import {openMapSnapshot} from '../../../../site/city2d-map-reader.js';
import {create,act} from '../../../society/model.mjs';
import {market} from '../../../../site/city2d-armory.js';
const {parse}=createRequire(resolve(process.env.WORKER_BUILD_TOOLS??import.meta.dirname,'package.json'))('acorn');
const readAST=s=>parse(s,{ecmaVersion:'latest',sourceType:'module'});
const host=`
function A(s,p,c,a,k,n,x,y,z=null){
 const labels=['combatBlasts','mounted','issue','fire','throw','reload','seized'];
 return ['kept',c.op,labels.length];
}
function V(s){return {armorySignals:s.armorySignals,original:29}}
async function W(e,u=null,c=null,f,b=false){
 let a;
 if(c.type==='armory'){
  const t=!!c.mounted;
  a=await e.query(t?'SELECT room,x,y,alias,vehicle FROM society_presence WHERE actor=? AND seen>?':
   'SELECT room,x,y,alias FROM society_presence WHERE actor=? AND vehicle=0 AND seen>?',u,15).first()
 }
 return a
}
export {A,V,W};
`;
test('changes only recognized contexts, edits are reversible and ambiguous shapes fail closed',()=>{
 const result=addCombat(host,readAST);
 assert.equal(removeCombat(result),host);
 assert.throws(()=>addCombat(result,readAST),/duplicate/);
 for(const bad of [
  host.replace('vehicle=0','vehicle<>1'),host.replace('function W','function W2').replace('await e.query','e.query'),
  host.replace('armorySignals','renamed').replace('s.armorySignals','s.renamed'),
  host.replace('first()','all()'),host.replace('seized','old'),host.replace('type===\'armory\'','type===\'other\'')
 ])assert.throws(()=>addCombat(bad,readAST));
 assert.throws(()=>removeCombat(result.slice(0,result.lastIndexOf('/*XL296:COMBAT:END*/'))));
});
const use=process.env.MAP_REVIEW_ROOT?test:test.skip;
use('isolated Worker entry, restricted environment, real query, armory command and save/restore hit a signed house',async t=>{
 const root=resolve(process.env.MAP_REVIEW_ROOT),shard=process.env.WORKER_ARTIFACT??'app';
 const file=key=>readFileSync(join(root,shard,key));
 const run=pathToFileURL(join(root,'scene.mjs')).href;
 const {attachNational}=await import(run);
 const patch=addCombat(host,readAST).replace('./world63-map296-runtime.mjs',run);
 const {W,A,V}=await import('data:text/javascript;base64,'+Buffer.from(patch).toString('base64'));
 const hash=v=>createHash('sha256').update(v).digest('hex');
 const bundle=JSON.parse(file('handoff.json')),bundleDigest=hash(file('handoff.json')),releaseDigest=hash('isolated');
 const {pin}=bundle;
 const previous={fetch:async()=>new Response('existing')};
 const owner=attachNational(previous,{bundle,bundleDigest,releaseDigest,names:readFileSync(join(root,'places.b64'),'utf8'),
  patched:{},prior:[],readRelease:()=>releaseDigest});
 const d=new DatabaseSync(':memory:');
 t.after(()=>d.close());
 d.exec('CREATE TABLE society_presence(actor TEXT PRIMARY KEY,room TEXT,x REAL,y REAL,alias TEXT,vehicle INTEGER,seen INTEGER); CREATE TABLE society_outfits(actor TEXT PRIMARY KEY,detail TEXT);');
 const world={XILE_DB:d,XL_MAP_296_ASSETS:{async fetch(req){
  const path=new URL(req.url).pathname.slice(bundle.prefix.length);
  if(!bundle.resources.some(r=>r.path===path))throw Error('unexpected path');
  return new Response(file('map/'+path));
 }}};
 const local={XILE_DB:d,query:(sql,...args)=>({first:async()=>d.prepare(sql).get(...args)})};
 const cmd=(op,model,mounted=false)=>({op,model,type:'armory',mounted});
 const view=await openMapSnapshot({pin,read:k=>file('map/'+k),acceptCandidate:true});
 const b=(await view.district(view.manifest.districts[0].id,pin)).blocks().next().value.lots[0];
 const [l,top,w]=b.rect;
 const x=l+w/2,y=top-14,style='v-pt91twardy',driver={style,drive:{style,x,y}};
 d.prepare('INSERT INTO society_presence VALUES(?,?,?,?,?,?,?)').run('actor','street',x,y,'isolated',1,30);
 const change=d.prepare('INSERT OR REPLACE INTO society_outfits VALUES(?,?)');
 change.run('actor',JSON.stringify(driver));
 const model='pt91-twardy';
 const fire={...cmd('fire',model,true),dx:0,dy:170};
 await assert.rejects(W(local,'actor',fire),/signed/);
 const reply=await owner.fetch(new Request('https://xn--fjqs1p.shop/api/world/society',{method:'POST'}),world,{});
 assert.equal(await reply.text(),'existing');
 const s=create(3600000);
 act(s,'actor',cmd('issue','glock18'),null,{...market,room:'street',alias:'isolated'},[]);
 const call=(q,pos)=>A(s,s.people.actor,q,pos,(ok,msg)=>{if(!ok)throw Error(msg)},[],id=>s.people[id],'actor');
 assert.deepEqual(call(cmd('surrender')),[ 'kept','surrender',7 ]);
 const original=s.people.actor.armory.items.glock18.rounds;
 call(cmd('issue',model));call(cmd('issue','ammo-125mm'));
 const state=()=>s.people.actor.armory.gear.vehicles[model];
 assert.equal(state().rounds,0);
 const reload=cmd('reload',model,true);
 const pose=await W(local,'actor',reload);
 assert.equal(pose.driverStyle,style);
 change.run('actor',JSON.stringify({...driver,drive:{...driver.drive,y:y+1}}));
 const stale=await W(local,'actor',reload);
 assert.equal(stale,undefined);assert.throws(()=>call(reload,stale),/驾驶/);
 change.run('actor',JSON.stringify(driver));
 call(reload,await W(local,'actor',reload));
 assert.equal(state().rounds,5);
 call(fire,await W(local,'actor',fire));
 assert.equal(state().rounds,4);assert.equal(s.people.actor.armory.items.glock18.rounds,original);
 const saved=JSON.stringify(s),loaded=JSON.parse(saved),shown=V(loaded);
 assert.equal(shown.original,29);
 assert.equal(shown.combatSurface.length,1);
 const p=shown.combatSurface[0];
 assert.ok(p.crater);
 assert.equal(p.facades[0].door,b.id);assert.equal(p.y,top);
 assert.equal(shown.armorySignals.at(-1).dy,14);
 assert.equal(loaded.people.actor.armory.gear.vehicles[model].rounds,4);
 assert.equal(JSON.stringify(loaded),saved);
 loaded.now=p.until;
 assert.deepEqual(V(loaded).combatSurface,[]);
});
