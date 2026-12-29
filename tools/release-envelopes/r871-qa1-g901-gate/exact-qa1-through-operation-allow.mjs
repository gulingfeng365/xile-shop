
// The original QA manufacturing host remains default-deny. Only the
// already-approved QA1 through-car, exact G901 physical route, and original
// owner commands may reach the existing society writer. No public or QA5
// admission and no new transport writer. The native railway owner still
// checks the live clock, station gate, CAS, exact receipts, and role scope.
async function qa1ThroughRailAllowed(b,p,want,env,uid){
 if(!obj(b)||b.type!=='railLife'||!uuid(b.request)||!want||p.uid!==uid||uid!==want.uid||
    p.cid!==want.cid||p.generation!==want.generation||p.username!=='xile_qa_01'||p.admin!==0)return false;
 const board=b.op==='board',onward=b.op==='onward',arrive=b.op==='arrive',stop=b.op==='requestStop';
 const basic=['type','op','request'];
 if(board){
  if(!exact(b,[...basic,'line','from','to','service','departureId','terminal','generation','cid','scope'])||
     b.line!=='G102'||b.from!=='喜乐西站'||b.to!=='松泽湖站'||b.service!=='G901'||b.terminal!=='潮田北站'||
     typeof b.departureId!=='string'||!/^G901@[0-9]{1,16}$/.test(b.departureId)||b.cid!==want.cid||b.generation!==want.generation)return false;
 }else if(onward){
  if(!exact(b,[...basic,'journey','generation'])||!uuid(b.journey)||b.generation!==want.generation)return false;
 }else if(arrive){
  if(!exact(b,[...basic,'line','journey'])||!ordinary(b.line)||!uuid(b.journey))return false;
 }else if(stop){
  if(!exact(b,[...basic,'journey','generation','stop'])||!uuid(b.journey)||b.generation!==want.generation||typeof b.stop!=='boolean')return false;
 }else return false;
 // Bind this second read to the same original current formal role/head.
 // This is evidence only, not a new receipt/clock/balance/position.
 const row=await env.XILE_DB.prepare(`SELECT e.body,w.version FROM society_world w JOIN society_entities e
  ON e.kind='people' AND e.entity_id=? AND e.revision<=w.version WHERE w.singleton=1 AND w.version>0`).bind(uid).first();
 if(!row||!nat(row.version))return false;
 const role=JSON.parse(row.body);
 if(role?.cid!==want.cid||role.generation!==want.generation||role.firm!==p.firm||role.role!==p.role||
    role.deceased===true||role.deceased===1||role.lifeStatus==='deceased'||role.incident!=null||role.suspended||role.health===0)return false;
 const worldScope=await H3(env.XILE_DB,uid,role);
 if(typeof worldScope!=='string'||!(/^[a-f0-9]{64}$/).test(worldScope))return false;
 const exactRoute=q=>!!q&&q.cid===want.cid&&q.generation===want.generation&&q.worldScope===worldScope&&
  q.express?.origin==='喜乐西站'&&q.express?.terminal==='潮田北站'&&q.express?.service==='G901'&&
  typeof q.express?.departureId==='string'&&/^G901@[0-9]{1,16}$/.test(q.express.departureId)&&uuid(q.express.run);
 const receipt=await env.XILE_DB.prepare('SELECT command,version FROM society_receipts WHERE actor=? AND request_id=?').bind(uid,b.request).first();
 if(receipt){
  // A retry never opens a fresh gate after expiry. Only the same original
  // committed command and same role-bound active/historical ticket may
  // reach the native writer's existing idempotent replay handling.
  if(!nat(receipt.version)||receipt.version>row.version||receipt.command!==JSON.stringify(b))return false;
  const journeyId=board?b.request:b.journey;
  const current=role.railJourney;
  const history=Array.isArray(role.railHistory)?role.railHistory.find(q=>q?.id===journeyId):null;
  return [current,history].some(q=>q?.id===journeyId&&exactRoute(q)&&
   (!board||q.express.departureId===b.departureId&&q.express.run===b.request&&b.scope===worldScope)&&
   (!arrive||q.line===b.line));
 }
 if(board){
  const pilot=_xl32Express507.railPilotScope(env);
  return !role.railJourney&&!!pilot&&pilot.uid===uid&&pilot.cid===want.cid&&pilot.generation===want.generation&&
   b.scope===worldScope&&_xl32Express507.railPilotAllows(env,uid,role);
 }
 // Admission expiry applies to new tickets only. A persisted already
 // authorized through trip can finish. No scope/clock changes or grant.
 const current=role.railJourney;
 if(!exactRoute(current)||current.id!==b.journey)return false;
 const trip=_xl32Express507.expressJourney(current,want.generation);
 if(!trip)return false;
 if(onward)return !!trip.next&&!current.stopRequested;
 if(arrive)return current.line===b.line;
 return stop&&!!trip.next;
}
