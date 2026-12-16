// Sandbox-only: the actual parcel registry, world clock, occupancy and receipts
// remain authoritative. A trial design carries no conveyance or real asset.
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
 const door=[q.i*840+(q.slot===2?180:640),streetTop(q.j)+streetInset(q.j)+520];
 requireSite(at&&Math.hypot(at.x-door[0],at.y-door[1])<86,'请到地块告示牌前，等待位置同步');
 const row=db.prepare('SELECT version,body FROM society_world WHERE singleton=1').get();
 const world=JSON.parse(row.body),records=world.development??={},old=records[id];
 const phase=old?.phase??q.phase;
 requireSite(revision===(old?.revision??0),'地块已变化，请重新查看');
 db.exec('CREATE TABLE IF NOT EXISTS trial_blueprints (plot TEXT,revision INTEGER,building TEXT,actor TEXT,op TEXT,plan TEXT,PRIMARY KEY(plot,revision))');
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
   cells:f.cells,fixtures:f.fixtures.filter(o=>!shaft(o)).map(({kind,cell,side})=>({kind,cell,side}))
  }))}
 }
 const next=revision+1,version=row.version+1;
 db.prepare('INSERT INTO trial_blueprints VALUES(?,?,?,?,?,?)').run(id,next,building,actor,op,removing?null:JSON.stringify(plan));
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
 return {revision:record.revision,owner:result.actor===actor,plan:JSON.parse(result.plan)}
}
