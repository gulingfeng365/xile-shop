import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {create,act} from '../development/society/model.mjs';
import {guest} from '../development/society/preview.mjs';
import {writeState} from '../development/society/storage.mjs';
import {world63HomeBuild} from '../development/society/world63-home-build.mjs';
import {apartment,wards} from '../site/city2d-atlas.js';
import {national} from '../site/city2d-grid.js';
import {shiftMs} from '../site/city2d-jobs.js';
import {makeIsolatedLineageOptions} from './isolated-lineage-options.mjs';

(national?test:test.skip)('a same-UID legacy home still reads while the real isolated lineage GET requires separate native role evidence',async t=>{
 const now=120*shiftMs,epoch='national-initial-world.formal.v2';
 const f=makeIsolatedLineageOptions({initial:now}),{db,env}=f,sql=env.XILE_DB;
 t.after(()=>db.close());
 const a=await guest(db,500),state=create(now),unit=wards.findIndex(x=>x.city===0);
 const cmd={type:'lease',unit},cost=act(state,a.id,cmd);assert.equal(cost,-60);
 const p=state.people[a.id];delete p.cid;delete p.generation;
 const old=structuredClone(p.lease);
 const legacyKey=createHash('sha256').update(JSON.stringify(['legacy-owner-slot',a.id,epoch,now,old.unit,old.until])).digest('hex');
 p.leasedHomeBuild={leaseKey:legacyKey,revision:2,diff:null};
 db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 const receipt=(actor,id,kind,delta,v)=>sql.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').bind(actor,id,kind,delta,v,now);
 await sql.batch([receipt('',epoch,'initial-national-world',0,2),...writeState(sql,state,2)]);
 await sql.batch([receipt(a.id,'original-legacy-home',JSON.stringify(cmd),cost,3),...writeState(sql,state,3)]);
 const save=()=>({
  uid:db.prepare('SELECT id FROM users WHERE id=?').get(a.id).id,
  actor:db.prepare("SELECT body FROM society_entities WHERE kind='people' AND entity_id=?").get(a.id).body,
  writes:db.prepare('SELECT total_changes() AS n').get().n,
  receipts:db.prepare("SELECT count(*) AS n FROM society_receipts WHERE actor=? AND request_id LIKE 'isolated-lineage-home:%'").get(a.id).n
 });
 const before=save();
 const home='/api/world/world63/home-build';
 const server=createServer(async(req,res)=>{
  try{
   let body;if(req.method==='POST'){const c=[];for await(const l of req)c.push(l);body=Buffer.concat(c);}
   const r=new Request('http://127.0.0.1:'+server.address().port+req.url,{method:req.method,headers:req.headers,body});
   const out=await (new URL(r.url).pathname===home?world63HomeBuild(r,env):f.fetch(r));
   res.writeHead(out.status,Object.fromEntries(out.headers));res.end(await out.text());
  }catch{res.writeHead(500);res.end('isolated-error')}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
 t.after(()=>new Promise(ok=>server.close(ok)));
 const base='http://127.0.0.1:'+server.address().port;
 const rq=(path,accept='application/json',data)=>fetch(base+path,{method:data?'POST':'GET',
  headers:{Cookie:'__Host-xile_session='+a.token,Accept:accept},body:data&&JSON.stringify(data)});
 const ordinary=await rq(home);assert.equal(ordinary.status,200,await ordinary.clone().text());
 const oldLayout=await ordinary.json();
 assert.equal(oldLayout.revision,2);assert.equal(oldLayout.unit,apartment(unit).id+':1');
 const options='/__lineage_qa/options?terminal=legacy-owner-needs-review';
 const opt=await rq(options);assert.equal(opt.status,409);
 assert.deepEqual(await opt.json(),{status:'waiting',code:'native-role-required',readOnly:true,
  returnTo:'/open-world',options:[],personalCategories:[]});
 const html=await rq(options,'text/html');assert.equal(html.status,409);
 assert.match(await html.text(),/账号与租约保持原状；角色需另行核验正式身份/);
 const read=await rq('/__lineage_qa/preview?terminal=legacy-owner-needs-review&intent=merely-a-client-reference');
 assert.equal(read.status,409);assert.deepEqual(await read.json(),{code:'native-role-required'});
 const execute=await rq('/__lineage_qa/execute','application/json',
  {terminal:'legacy-owner-needs-review',intent:'merely-a-client-reference',basis:{}});
 assert.equal(execute.status,404);assert.deepEqual(await execute.json(),{code:'execution-disabled'});
 assert.deepEqual(await (await rq(home)).json(),oldLayout);
 const after=save();assert.deepEqual(after,before);assert.equal(after.receipts,0);
 const role=JSON.parse(after.actor);assert.equal(Object.hasOwn(role,'cid'),false);
 assert.deepEqual(role.lease,old);assert.equal(role.leasedHomeBuild.leaseKey,legacyKey);
});
