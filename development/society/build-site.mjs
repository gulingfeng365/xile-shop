import {storeTemplate,templateBody} from './build-templates.mjs';
// Sandbox-only: the actual parcel registry, world clock, occupancy and receipts
// remain authoritative. A trial design carries no conveyance or real asset.
import {isDeepStrictEqual} from 'node:util';
import {emptySuite,suiteError} from '../../site/city2d-build-suite.js';
import {byDoor} from '../../site/city2d-development.js';
import {streetTop,streetInset} from '../../site/city2d-grid.js';
import {plotError,shaft} from '../../site/city2d-build-plot-model.js';

export class SiteError extends Error{
 constructor(status,message){super(message);this.status=status}
}
function requireSite(value,message,status=409){
 if(!value)throw new SiteError(status,message)
}

export function siteCommand(db,actor,input,digest,now){
 const {id,revision,plan,op,eventId}=input,q=byDoor.get(id);
 requireSite(q&&['construct','remodel','remove'].includes(op),'请在建设用地操作',400);
 const request='trial-site:'+eventId;
 const receipt=db.prepare('SELECT command FROM society_receipts WHERE actor=? AND request_id=?').get(actor,request);
 if(receipt){
  requireSite(receipt.command===digest,'重复请求内容不一致');
  return {replay:true}
 }
 const at=db.prepare("SELECT x,y FROM society_presence WHERE actor=? AND room='street' AND vehicle=0 AND seen>?").get(actor,Date.now()-5000);
 const door=[q.i*840+(q.slot===2?180:640)+((q.key*4+q.slot)%3-1)*10,streetTop(q.j)+streetInset(q.j)+520];
 requireSite(at&&Math.hypot(at.x-door[0],at.y-door[1])<86,'请到地块告示牌前，等待位置同步');
 const row=db.prepare('SELECT version,body FROM society_world WHERE singleton=1').get();
 const world=JSON.parse(row.body),records=world.development??={},old=records[id];
 const phase=old?.phase??q.phase;
 requireSite(revision===(old?.revision??0),'地块已变化，请重新查看');
 db.exec('CREATE TABLE IF NOT EXISTS trial_blueprints (plot TEXT,revision INTEGER,building TEXT,actor TEXT,op TEXT,plan TEXT,PRIMARY KEY(plot,revision))');
 db.exec('CREATE INDEX IF NOT EXISTS trial_blueprints_by_building ON trial_blueprints(building,revision)');
 const building=op==='construct'?crypto.randomUUID():old?.building;
 if(op==='construct')requireSite(phase==='vacant','此处已有工程');
 else{
  requireSite(phase==='open'&&building,'请先等待工程完成');
  const owner=db.prepare('SELECT actor FROM trial_blueprints WHERE plot=? AND revision=?').get(id,revision);
  requireSite(owner?.actor===actor,'仅试建者可改造或拆除',403);
  requireSite(!world.enterprises?.[id],'请先处理企业登记');
  requireSite(!db.prepare('SELECT actor FROM society_presence WHERE room LIKE ? AND seen>?').get(id+':%',Date.now()-7000),'仍有人在楼内，请先离开')
 }
 const removing=op==='remove';
 let exterior;
 if(!removing){
  const error=plotError(plan);requireSite(!error,error,400);
  // Only the outer shell is published in the street snapshot.
  exterior={version:1,roof:plan.roof,floors:plan.floors.map(f=>({
   ...(f.facade?{facade:f.facade}:{}),cells:f.cells,fixtures:f.fixtures.filter(o=>!shaft(o)).map(({kind,cell,side})=>({kind,cell,side}))
  }))}
 }
 if(op!=='construct')checkInteriors(db,building,removing?null:plan);
 const next=revision+1,version=row.version+1;
 db.prepare('INSERT INTO trial_blueprints VALUES(?,?,?,?,?,?)').run(id,next,building,actor,op,removing?null:storeTemplate(db,plan));
 // Match CITY's 10/30 game minutes and settleSites lifecycle. Never advance time.
 records[id]={revision:next,builder:'隔离试建',kind:0,phase:removing?'clearing':'building',
  until:now+(removing?10:30)*60000,building:removing?undefined:building,exterior};
 db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)').run(actor,request,digest,0,version,now);
 db.prepare('UPDATE society_world SET version=?,body=? WHERE singleton=1').run(version,JSON.stringify(world));
 return {revision:next,until:records[id].until}
}

export function readSite(db,actor,id){
 const row=db.prepare('SELECT body FROM society_world WHERE singleton=1').get();
 const record=row&&JSON.parse(row.body).development?.[id];
 requireSite(byDoor.has(id)&&record?.phase==='open'&&record.building,'建筑未开放');
 const result=db.prepare('SELECT actor,plan FROM trial_blueprints WHERE plot=? AND revision=?').get(id,record.revision);
 requireSite(result,'图纸缺失');
 return {revision:record.revision,owner:result.actor===actor,plan:JSON.parse(templateBody(db,result.plan))}
}

const uuid='[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}';
const assetId=new RegExp('^'+uuid+'$');
export const suiteUnit=new RegExp('^site:('+uuid+'):([1-9]|1[0-2])$');

// Only additions and changed finishes are stored. The shell stays in trial_blueprints.
export function suiteDelta(blueprint,index,plan){
 const error=suiteError(blueprint,index,plan);
 requireSite(!error,error,400);
 const base=emptySuite(blueprint,index),diff={v:1};
 for(const key of ['floor','paper','ceiling','items','walls','labels']){
  if(!isDeepStrictEqual(plan[key],base[key]))diff[key]=plan[key]
 }
 return Object.keys(diff).length===1?null:diff
}

export function restoreSuite(blueprint,index,diff,assets){
 requireSite(blueprint?.floors?.[index]&&Number.isInteger(index),'住宅楼层不存在');
 const plan={...emptySuite(blueprint,index),...diff};
 requireSite(isDeepStrictEqual(suiteDelta(blueprint,index,plan),diff),'室内增量异常');
 const remaining=new Set(plan.items.map(item=>item.id)),seen=new Set();
 for(const {id,actor,sold} of assets){
  requireSite(typeof id==='string'&&assetId.test(id)&&!seen.has(id)&&typeof actor==='string'&&actor&&
   (sold===0||sold===1)&&remaining.delete(id)===(sold===0),'家具资产登记异常');
  seen.add(id)
 }
 requireSite(!remaining.size,'缺少家具资产登记');
 return plan
}

export function readSuite(db,actor,unit){
 const [,building,floor]=suiteUnit.exec(unit),index=Number(floor)-1;
 requireSite(db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='trial_blueprints'").get(),'建筑不存在',404);
 const row=db.prepare('SELECT * FROM trial_blueprints WHERE building=? ORDER BY revision DESC LIMIT 1').get(building);
 requireSite(row&&row.op!=='remove','建筑不存在',404);
 const key='$.development."'+row.plot+'"';
 const record=JSON.parse(db.prepare('SELECT json_extract(body,?) AS record FROM society_world WHERE singleton=1').get(key)?.record??'null');
 requireSite(record?.phase==='open'&&record.building===building&&record.revision===row.revision,'建筑未开放');
 const blueprint=JSON.parse(templateBody(db,row.plan));
 requireSite(blueprint.floors[index],'住宅楼层不存在',404);
 return {blueprint,index,canEdit:row.actor===actor,revision:row.revision}
}

function checkInteriors(db,building,blueprint){
 if(!db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='trial_build'").get())return;
 const prefix='site:'+building+':';
 const rows=db.prepare('SELECT unit,diff FROM trial_build WHERE unit GLOB ?').all(prefix+'*');
 for(const {unit,diff} of rows){
  const index=Number(unit.slice(prefix.length))-1;
  const assets=db.prepare('SELECT id,actor,sold FROM trial_asset_units JOIN trial_assets USING(id) WHERE unit=?').all(unit);
  if(!blueprint?.floors[index]){
   requireSite(assets.every(a=>a.sold===1)&&diff==='null',(index+1)+' 层仍有装修，请先出售家具并恢复空房');
  }else{
   try{restoreSuite(blueprint,index,JSON.parse(diff),assets)}
   catch(error){throw new SiteError(409,(index+1)+' 层装修与新图纸冲突：'+error.message)}
  }
 }
 // Keep revision tombstones for removed floors so re-adding a floor cannot revive a stale draft.
 db.prepare('UPDATE trial_build SET revision=revision+1 WHERE unit GLOB ?').run(prefix+'*')
}
