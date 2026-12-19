import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {sandbox,guest} from '../../society/preview.mjs';
import {create} from '../../society/model.mjs';
import {newBlankPlayer} from '../../society/player-shape.mjs';
import {world63OwnerEntry} from '../../society/world63-owner-entry.mjs';
import {jobAt} from '../../../site/city2d-jobs.js';
import {national} from '../../../site/city2d-grid.js';

const source=readFileSync(new URL('../../../site/city2d-society.js',import.meta.url),'utf8');
const a=source.indexOf("    if(world63OwnerPlay&&visualReturnScope&&!sessionRejected&&f.mine===true){");
const b=source.indexOf("    if(f.mine&&f.dispatchReceipts?.length){",a);
assert.ok(a>=0&&b>a,'actual 企业 card owns this authorized read');
const draw=new Function('ctx','with(ctx){'+source.slice(a,b)+'}');
function card(data,firm,{scope=data.visualReturnScope,rejected=false}={}){
 const rows=[];
 draw({world63OwnerPlay:true,visualReturnScope:scope,sessionRejected:rejected,f:data.firms[firm],firm,
  me:data.me,work:data.me.work,jobAt,r:{},el(_r,_tag,text){const row={text,dataset:{}};rows.push(row);return row}});
 return rows
}
(national?test:test.skip)('official company card uses only the authenticated same-operation same-workplace wage reserve, never monthly costs',async t=>{
 const env=sandbox(':memory:');t.after(()=>env.db.close());
 const [owner,worker]=await Promise.all([guest(env.db,156),guest(env.db,176)]);
 const now=21600000,state=create(now),a=6,b=7;
 // Existing detached save: the owner has a completed, unpaid shift in one
 // of two firms. The other worker's escrow must never be projected on it.
 for(const i of [a,b])state.firms[i].owner=owner.id;
 state.firms[a].staff=[owner.id,worker.id];
 state.people[owner.id]={...newBlankPlayer(),firm:a,role:0,work:{done:true,elapsed:450000,last:now,escrow:12}};
 state.people[worker.id]={...newBlankPlayer(),firm:a,role:1,work:{done:true,elapsed:450000,last:now,escrow:14}};
 env.db.prepare("INSERT INTO society_receipts VALUES('','national-initial-world.formal.v1','initial-national-world',0,1,?)").run(now);
 env.db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
 Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',WORLD63_DUAL_PHASE:'cutover-v1',
  WORLD_CLOCK:{fetch:()=>Response.json({worldMs:now,motionMs:0,rate:1.5,paused:false,revision:1,protocol:'world63-dual-phase-v1'})}});
 const app=world63OwnerEntry({}),read=async who=>{
  const res=await app.fetch(new Request('https://isolated-firm-read.invalid/api/world/world63/society',{
   headers:{'X-Xile-Map-Mode':'national-63',Cookie:'__Host-xile_session='+who.token}}),env);
  assert.equal(res.status,200,await res.clone().text());return res.json()
 };
 const changes=()=>env.db.prepare('SELECT total_changes() n').get().n,before=changes();
 const [own,nonowner]=await Promise.all([read(owner),read(worker)]);
 assert.equal(own.account.deposit,156);assert.equal(nonowner.account.deposit,176);
 assert.ok(own.firms[a].mine&&!nonowner.firms[a].mine);
 const same=card(own,a),different=card(own,b);
 assert.match(same[0].text,/月度收入、已付工资与维护支出尚未核实/);
 assert.match(same[1].text,/本单位的当前班次已预留 12 联邦币，尚未入账/);
 assert.equal(same[1].dataset.companyOwnShift,'');
 assert.equal(different.length,1,'same owner does not mix workplaces');
 assert.deepEqual(card(nonowner,a),[],'none of current employee or former owner gets an owner projection');
 assert.deepEqual(card(own,a,{scope:null}),[]);
 assert.deepEqual(card(own,a,{rejected:true}),[]);
 assert.equal(card({...own,me:{...own.me,work:{...own.me.work,escrow:null}}},a).length,1,'missing amounts never become zero');
 assert.equal(changes(),before,'actual official GET and original UI only read; no wage, sales, maintenance or financial writes');
 assert.equal((await read(owner)).account.deposit,156);
 assert.match(source,/visualReturnScope=null;npcAgeOrigin=null;\n    body\.querySelector\('\[data-court-review\]'\)\?\.remove\(\);\n    body\.querySelectorAll\('\[data-company-own-shift\]'\)\.forEach\(node=>node\.remove\(\)\)/);
});
