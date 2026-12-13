// api/assembly.js
// Archive only. Stored stages are evidence, not current permissions or a new result.
async function assemblyArchive({request,env}){
 const db=env.XILE_DB;
 const failure=()=>json({error:'暂时无法读取历史议案。'},503);
 if(!db)return failure();
 try{
  const now=new Date().toISOString();
  if(new URL(request.url).searchParams.get('view')==='policies'){
   const data=await db.prepare("SELECT id,ends_at AS until FROM assembly_proposals WHERE stage='enacted' AND enacted_at<=? AND ends_at>? ORDER BY id").bind(now,now).all();
   return json({readOnly:true,activePolicies:data.results.filter(x=>Object.hasOwn(assemblyBills,x.id)).map(x=>({id:x.id,title:assemblyBills[x.id].title,until:x.until}))});
  }
  const {user,error}=await currentUser(request,env);
  if(error)return failure();
  const rows=await db.prepare(`SELECT p.id,p.stage,p.opened_at,p.closes_at,p.closed_at,p.enacted_at,p.ends_at,
   CASE WHEN p.stage='open' THEN COALESCE(t.yes,0) ELSE p.yes END AS yes,
   CASE WHEN p.stage='open' THEN COALESCE(t.no,0) ELSE p.no END AS no,
   CASE WHEN p.stage='open' THEN COALESCE(t.abstain,0) ELSE p.abstain END AS abstain,
   (SELECT choice FROM assembly_ballots b WHERE b.proposal_id=p.id AND b.user_id=?) AS mine
   FROM assembly_proposals p LEFT JOIN(SELECT proposal_id,SUM(choice='yes') AS yes,SUM(choice='no') AS no,SUM(choice='abstain') AS abstain FROM assembly_ballots GROUP BY proposal_id)t ON t.proposal_id=p.id
   ORDER BY p.id`).bind(user?.id??null).all();
  const proposals=rows.results.map(row=>{
   const bill=Object.hasOwn(assemblyBills,row.id)?assemblyBills[row.id]:null;
   const counts={yes:row.yes,no:row.no,abstain:row.abstain};
   const final=['closed','enacted'].includes(row.stage)&&bill&&Object.values(counts).every(v=>Number.isSafeInteger(v)&&v>=0);
   // The prior rule is applied only to a recorded final tally, never to an incomplete ballot.
   const passed=final?bill.npc.yes+assemblyRepresentation(counts).yes>=16:null;
   return {id:row.id,title:bill?.title??row.id,description:bill?.description??null,
    stage:'archived',recordedStage:row.stage,openedAt:row.opened_at,closesAt:row.closes_at,closedAt:row.closed_at,
    enactedAt:row.enacted_at,until:row.ends_at,counts,passed,myVote:row.mine??null};
  });
  const activePolicies=proposals.filter(p=>Object.hasOwn(assemblyBills,p.id)&&p.recordedStage==='enacted'&&p.enactedAt<=now&&p.enactedAt&&p.until>now).map(p=>({id:p.id,title:p.title,until:p.until}));
  return json({readOnly:true,eligible:false,canGovern:false,authenticated:!!user,proposals,activePolicies},200,{vary:'Cookie'});
 }catch{return failure();}
}
const onRequestExtra_assembly_get=assemblyArchive;
const onRequestExtra_assembly_post=()=>json({error:'旧议案已归档，不再接受投票、结案或执行。',readOnly:true},410,{allow:'GET'});
