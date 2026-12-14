// Plan from a real list_agents snapshot. No agent is started/interrupted by
// this module: the owning lead applies a command, then reconciles its result.
const STATES=new Set(['queued','running','waiting-children','yielded','done','blocked']);
const alive=x=>x==='running'||x==='waiting-children';
const id=s=>typeof s==='string'&&/^[a-z0-9][a-z0-9_-]*$/i.test(s);
const path=s=>typeof s==='string'&&/^\/root(?:\/[a-zA-Z0-9_-]+)*$/.test(s);
export function planCoordination({items,snapshot,maxActive=7}={}){
 if(!Array.isArray(items)||!Array.isArray(snapshot)||!Number.isSafeInteger(maxActive)||maxActive<2||maxActive>64)throw Error('coordination:invalid-input');
 const table=new Map(),agents=new Map();
 for(const a of snapshot){
  if(!path(a?.agent_name)||agents.has(a.agent_name))throw Error('coordination:invalid-snapshot');
  agents.set(a.agent_name,a.agent_status==='running');
 }
 if(!agents.get('/root'))throw Error('coordination:missing-root');
 for(const item of items){
  if(!id(item?.id)||table.has(item.id)||!STATES.has(item.state)||!path(item.agent)
   ||item.agent==='/root'||!Array.isArray(item.dependsOn)||!Array.isArray(item.owns)
   ||new Set(item.owns).size!==item.owns.length)throw Error('coordination:invalid-item');
  table.set(item.id,item);
 }
 const walking=new Set(),done=new Set();
 function check(item){
  if(walking.has(item.id))throw Error('coordination:dependency-cycle');
  if(done.has(item.id))return;
  walking.add(item.id);
  for(const d of item.dependsOn){
   if(!table.has(d))throw Error('coordination:undefined-dependency');
   check(table.get(d));
  }
  walking.delete(item.id);done.add(item.id);
 }
 for(const i of table.values())check(i);
 const active=[...agents.values()].filter(Boolean).length;
 if(active>maxActive)throw Error('coordination:bad-capacity');
 const busyPaths=new Set(), files=new Set(),commands=[];
 for(const i of table.values())if(alive(i.state)&&agents.get(i.agent)){
  busyPaths.add(i.agent);
  for(const f of i.owns)files.add(f);
  // The lead explicitly records handoff evidence and outstanding children
  // first. Merely waiting never makes its execution slot free.
  if(i.state==='waiting-children'&&typeof i.checkpoint==='string'&&i.checkpoint.trim().length>=8){
   const children=items.filter(c=>c.agent.startsWith(i.agent+'/')&&c.agent.slice(i.agent.length+1).indexOf('/')<0&&c.state!=='done');
   if(children.length&&children.every(c=>agents.get(c.agent)||c.state==='blocked'))
    commands.push({action:'yield-checkpointed-lead',id:i.id,agent:i.agent});
  }
 }
 let free=maxActive-active,heldForChildren=0;
 for(const i of [...items].sort((a,b)=>(b.priority??0)-(a.priority??0))){
  if(free<=0)break;
  if(!['queued','yielded'].includes(i.state)||agents.get(i.agent)||busyPaths.has(i.agent)
    ||i.dependsOn.some(k=>table.get(k).state!=='done')||i.owns.some(f=>files.has(f)))continue;
  const parent=i.agent.slice(0,i.agent.lastIndexOf('/'));
  if(!agents.get(parent)&&i.state==='queued')continue;
  // An interrupted/completed thread is carried on with followup, never
  // replaced; a new child requires a still-running parent to dispatch it.
  let action=i.state==='yielded'||agents.has(i.agent)?'resume-existing':'spawn-new';
  const needsChild=action==='spawn-new'&&i.returnsChildren>0?1:0;
  if(free<1+needsChild)continue;
  commands.push({action,id:i.id,agent:i.agent,parent});
  free-=1+needsChild;heldForChildren+=needsChild;busyPaths.add(i.agent);for(const f of i.owns)files.add(f);
 }
 return {maxActive,active,freeBefore:maxActive-active,heldForChildren,commands};
}
