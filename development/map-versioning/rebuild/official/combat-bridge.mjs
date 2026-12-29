// Applied only inside the owner's source boundary. This code does not log
// any source, SQL results, account identifiers, settings or binding values.
// Insertions are paired and reversible. A caller also verifies full SHA-256
// before and after reversing a prior insertion and before each deployment.
const startCombat='/*XL296:COMBAT:BEGIN*/';
const endCombat='/*XL296:COMBAT:END*/';
const combatName='__xl296CombatV1';
export function removeCombat(source){
 const chunks=source.split(startCombat);
 const parts=chunks.slice(1).map(value=>value.split(endCombat));
 if(parts.some(x=>x.length!==2)||chunks[0].includes(endCombat))throw Error('incomplete combat marker');
 return chunks[0]+parts.map(x=>x[1]).join('');
}
export function addCombat(source,parse){
 const check=(v,at)=>{if(!v)throw Error('unverified armory shape: '+at)};
 check(!source.includes(startCombat)&&!source.includes(endCombat)&&!source.includes(combatName),'duplicate');
 const program=parse(source),text=n=>source.slice(n.start,n.end);
 const has=(n,s)=>text(n).includes(s);
 const functions=program.body.filter(f=>f.type==='FunctionDeclaration'&&!f.generator);
 function one(arity,match){
  const results=functions.filter(f=>f.params.length===arity&&has(f,match));
  check(results.length===1,'ambiguous '+arity);
  return results[0];
 }
 const action=one(9,'combatBlasts'),view=one(1,'armorySignals');
 const oldPresence='SELECT room,x,y,alias,vehicle FROM society_presence WHERE actor=? AND seen>?';
 const world=one(5,oldPresence);
 check(!action.async&&!view.async&&world.async&&['mounted','issue','fire','throw','reload','seized'].every(v=>has(action,v)),'commands');
 const name=q=>{
  const p=q.type==='AssignmentPattern'?q.left:q;
  check(p.type==='Identifier','local');return p.name;
 };
 const cmd=name(world.params[2]),env=name(world.params[0]);
 const locations=[];
 function walk(n,parents){
  if(!n||!n.type)return;
  if(n.type==='Literal'&&n.value===oldPresence)locations.push([n,...parents.slice().reverse()]);
  parents.push(n);
  for(const k in n){
   const v=n[k];
   if(Array.isArray(v))for(const a of v)walk(a,parents);
   else if(v&&typeof v==='object')walk(v,parents);
  }
  parents.pop();
 }
 walk(world.body,[]);
 check(locations.length===1,'presence count');
 const [literal,cond,query,member,call,wait,assign,stmt]=locations[0];
 check(cond.type==='ConditionalExpression'&&literal===cond.consequent&&
  cond.alternate.type==='Literal'&&cond.alternate.value==='SELECT room,x,y,alias FROM society_presence WHERE actor=? AND vehicle=0 AND seen>?'&&
  cond.test.type==='Identifier'&&query.type==='CallExpression'&&query.arguments[0]===cond&&
  member.type==='MemberExpression'&&member.property.name==='first'&&call.type==='CallExpression'&&
  wait.type==='AwaitExpression'&&assign.type==='AssignmentExpression'&&assign.operator==='='&&
  assign.right===wait&&stmt.type==='ExpressionStatement'&&stmt.expression===assign,'presence query');
 const block=locations[0].find(n=>n.type==='IfStatement');
 check(block?.consequent?.type==='BlockStatement'&&has(block.test,'armory')&&has(block.test,cmd),'outside player actions');
 const spot=name(assign.left),viewReturn=view.body.body.at(-1);
 check(viewReturn.type==='ReturnStatement'&&viewReturn.argument?.type==='ObjectExpression'&&
  has(viewReturn,'armorySignals')&&!has(viewReturn,'combatSurface'),'snapshot');
 const N=combatName;
 const edits=[
  [0,'import {nationalCombat as '+N+'} from "./world63-map296-runtime.mjs";\n'],
  [action.body.start+1,'if('+N+'.handles('+name(action.params[2])+'))return '+N+'.action(...arguments);'],
  [viewReturn.argument.start+1,'combatSurface:'+N+'.surface('+name(view.params[0])+'),'],
  [cond.test.start,'('+N+'.mounted('+cmd+')??'],
  [cond.test.end,')'],
  [literal.start,N+'.mountedQuery||'],
  [assign.start,'('],
  [assign.end,',await '+N+'.prepare('+env+','+cmd+','+spot+'),'+spot+')']
 ];
 let result=source;
 for(const [i,s] of edits.sort((a,b)=>b[0]-a[0])){
  result=result.slice(0,i)+startCombat+s+endCombat+result.slice(i);
 }
 check(removeCombat(result)===source,'rollback');
 const after=parse(result);
 check(after.body.length===program.body.length+1,'module graph');
 return result;
}
