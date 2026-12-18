// Experimental, loopback-only acceptance: no session, storage or fare in the game.
import {randomUUID} from 'node:crypto';

export function isolatedCoachPilot({proof,catalogue,clock,identify,poseAt,canReach}){
 const routeName='青松山线',from='风车原',to='青松岭',dwell=9000;
 const line=catalogue.find(l=>l.mode==='大巴'&&l.name===routeName);
 if(!line||line.path.indexOf(to)-line.path.indexOf(from)!==1||
    proof?.stations?.length!==2||proof.stations[0].name!==from||proof.stations[1].name!==to||
    ![proof.leg?.travel,proof.leg?.length].every(n=>Number.isFinite(n)&&n>0)||
    !Array.isArray(proof.leg?.poses)||proof.leg.poses.length<3)throw new Error('No surveyed coach service');
 const cohort=new Map(),vehicleId='isolated-coach-'+randomUUID();
 const arrival=dwell+proof.leg.travel;
 function run(t){
  if(!Number.isFinite(t)||t<0||t>=arrival+dwell)return null;
  const leaving=t<dwell,stopped=leaving||t>=arrival,index=t>=arrival?1:0;
  const point=poseAt(proof.leg,Math.min(proof.leg.travel,Math.max(0,t-dwell)));
  const stop=stopped?proof.stations[index]:null;
  return {...point,mode:'大巴',color:line.color,route:'isolated-coach:qing-song:one-way',name:routeName,
   vehicleId,cycle:0,bus:true,stopped,atStop:stop?.name??null,nextStop:index===0?to:null,
   alightOnly:index===1,groundRevision:'isolated-survey-v1',doorX:stop?.doorX,doorY:stop?.doorY,
   footX:stop?.footX,footY:stop?.footY};
 }
 const key=role=>JSON.stringify([role.uid,role.cid,role.generation,role.world]);
 const wants=(s,op)=>s?.state===op;
 function format(role,t){
  const record=cohort.get(key(role)),coach=run(t);
  if(wants(record,'alighted'))return {state:'alighted',landing:record.landing,receipt:record.receipt};
  if(wants(record,'aboard'))return {state:coach?.alightOnly?'arrived':coach?'aboard':'awaiting-arrival',
   ...(coach?{coach:{vehicleId:coach.vehicleId,x:coach.x,y:coach.y,angle:coach.angle,atStop:coach.atStop}}:{}),receipt:record.receipt};
  if(!record)return {state:'view-only',route:routeName,from,to};
  return {state:'waiting',route:routeName,from,to,...(coach?.atStop===from&&canReach(role,coach)?{vehicleId}: {})};
 }
 const page=(s)=>{
  const op=s.state==='view-only'?'wait':s.state==='waiting'&&s.vehicleId?'board':s.state==='arrived'?'alight':null;
  const labels={wait:'开始候车',board:'从右侧门上车',alight:'在青松岭下车'};
  return '<!doctype html><meta charset="utf-8"><title>隔离大巴验收</title><main><h1>青松山线：风车原 → 青松岭</h1>'+
   '<p>隔离试验，不代表官网运营，不收取联邦币。</p><p data-state="'+s.state+'">'+s.state+'</p>'+
   (op?'<form method="post" action="/'+op+'"><input type="hidden" name="vehicleId" value="'+(s.vehicleId??s.receipt?.vehicleId??'')+
    '"><button>'+labels[op]+'</button></form>':'')+'</main>';
 };
 return async (req,res)=>{
  const answer=(status,data,html=false)=>{res.writeHead(status,{'cache-control':'no-store','content-type':html?'text/html;charset=utf-8':'application/json;charset=utf-8'});res.end(html?data:JSON.stringify(data));};
  if(req.socket.remoteAddress!=='127.0.0.1'||req.socket.localAddress!=='127.0.0.1'){
   answer(403,{code:'loopback-only'});return;
  }
  const role=identify(req),t=clock();
  if(!role||typeof role.uid!=='string'||!role.uid||typeof role.cid!=='string'||!role.cid||
     !Number.isInteger(role.generation)||role.generation<1||role.world!=='isolated-r134'){
   answer(403,{code:'no-isolated-role'});return;
  }
  if(!Number.isFinite(t)||t<0){answer(503,{code:'clock-unavailable'});return;}
  const url=new URL(req.url,'http://127.0.0.1');
  if(req.method==='GET'){if(url.pathname==='/'){answer(200,page(format(role,t)),true);return;}
   if(url.pathname==='/state'){answer(200,format(role,t));return;}answer(404,{code:'unknown-path'});return;}
  if(req.method!=='POST'){answer(405,{code:'method-not-allowed'});return;}
  let body='';for await(const piece of req){body+=piece.toString();if(body.length>256){answer(413,{code:'form-too-large'});return;}}
  const submitted=new URLSearchParams(body).get('vehicleId'),current=clock();
  if(!Number.isFinite(current)||current<0){answer(503,{code:'clock-unavailable'});return;}
  const scope=key(role),record=cohort.get(scope),coach=run(current);
  if(url.pathname==='/wait'){
   if(!record)cohort.set(scope,{state:'waiting'});
  }else if(url.pathname==='/board'){
   if(submitted!==vehicleId){answer(409,{code:'different-vehicle'});return;}
   if(wants(record,'aboard')){answer(200,format(role,current));return;}
   if(!wants(record,'waiting')||coach?.atStop!==from||!canReach(role,coach)){
    answer(409,{code:'same-coach-right-door-not-ready'});return;
   }
   cohort.set(scope,{state:'aboard',receipt:{id:randomUUID(),vehicleId,from,to}});
  }else if(url.pathname==='/alight'){
   if(submitted!==vehicleId){answer(409,{code:'different-vehicle'});return;}
   if(wants(record,'alighted')){answer(200,format(role,current));return;}
   if(!wants(record,'aboard')||!coach?.alightOnly||coach.atStop!==to){
    answer(409,{code:'same-coach-not-docked'});return;
   }
   cohort.set(scope,{...record,state:'alighted',landing:{station:to,x:coach.footX,y:coach.footY}});
  }else{answer(404,{code:'unknown-path'});return;}
  res.writeHead(303,{location:'/', 'cache-control':'no-store'});res.end();
 };
}
