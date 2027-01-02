// Source-only verified bridge-bank graph paths. No map writes, travel claims, or authority.
const ck=(x,m)=>{if(!x)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),dist=pts=>pts.reduce((n,p,i)=>n+(i?Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1]):0),0)/24;
const sig=n=>[n.i,n.j,n.x,n.y],sameNode=(a,b)=>!!a&&!!b&&a.key===b.key&&same(sig(a),sig(b))&&same(a.p,b.p),cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
function bank(channel,p){const [a,b]=channel,dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy),d=cross(a,b,p)/len,margin=48+8*(Math.abs(dx)+Math.abs(dy))/len;return Math.abs(d)>margin?Math.sign(d):0}
function finiteIntersection(a,b,u,v){return Math.min(a[0],b[0])<=Math.max(u[0],v[0])&&Math.max(a[0],b[0])>=Math.min(u[0],v[0])&&Math.min(a[1],b[1])<=Math.max(u[1],v[1])&&Math.max(a[1],b[1])>=Math.min(u[1],v[1])&&cross(a,b,u)*cross(a,b,v)<=0&&cross(u,v,a)*cross(u,v,b)<=0}
function joinParts(parts){const out=[];for(const a of parts)for(const p of a){if(!out.length||!same(out.at(-1),p))out.push(p);}return out}
function graphVerifier(ground,admin,water,grid){
 const memo=new Map(),check=pts=>{
  if(!Array.isArray(pts)||!pts.length)return false;
  for(let k=0;k<pts.length;k++){const a=pts[Math.max(0,k-1)],b=pts[k],box=[Math.min(a[0],b[0])-8,Math.min(a[1],b[1])-8,Math.abs(a[0]-b[0])+16,Math.abs(a[1]-b[1])+16];
   if(!admin.contains(box)||!ground.clear(a,b,8)||!ground.clear(b,a,8))return false;
   if(water(a,b)&&!ground.bridgeDeck(Math.floor((a[0]+b[0])/1680),grid.streetRow((a[1]+b[1])/2),a,b))return false;
  }
  return true;
 };
 function node(i,j,x,y){const p=ground.footCorner(i,j,x,y);return p?{i,j,x,y,p,key:grid.blockKey(i,j)*4+(x>0?1:0)+(y>0?2:0)}:null;}
 function edges(n){
  if(memo.has(n.key))return memo.get(n.key);
  let result=[];
  for(const part of ground.neighbours(n)){
   const q=part.node;if(!q||!part.id||!same(part.path[0],n.p)||!same(part.path.at(-1),q.p)||!check(part.path))continue;
   const back=[...ground.neighbours(q)].find(t=>t.id===part.id&&sameNode(t.node,n)&&same(t.path[0],q.p)&&same(t.path.at(-1),n.p)&&check(t.path));
   if(!back)continue;
   result.push({from:n,to:q,id:part.id,forward:part.path,reverse:back.path,metres:Math.max(dist(part.path),dist(back.path))});
  }
  result.sort((a,b)=>a.id.localeCompare(b.id,'en')||a.to.key-b.to.key);
  memo.set(n.key,result);return result;
 }
 return{node,edges,check};
}
const budget=Object.freeze({maxHops:4,maxArmM:180,maxNodes:128});
function armSearch(v,start,opposite,bridgeId,channel){
 const seen=new Map([[start.key,0]]),queue=[{node:start,edges:[],nodes:[start],metres:0}],found=[];let truncated=false;
 for(let k=0;k<queue.length;k++){
  const q=queue[k],b=bank(channel,q.node.p);
  // Require another actual street junction, not just an apron or another corner of the bridge endpoints.
  if(b&&q.edges.some(e=>e.from.i!==e.to.i||e.from.j!==e.to.j)&&
     (q.node.i!==start.i||q.node.j!==start.j)&&(q.node.i!==opposite.i||q.node.j!==opposite.j))found.push({...q,bank:b});
  if(q.edges.length>=budget.maxHops)continue;
  for(const e of v.edges(q.node)){
   if(e.id===bridgeId||e.to.key===opposite.key||q.nodes.some(n=>n.key===e.to.key))continue;
   const d=q.metres+e.metres;if(d>budget.maxArmM)continue;
   if((seen.get(e.to.key)??Infinity)<=d)continue;
   if(queue.length>=budget.maxNodes){truncated=true;continue;}
   seen.set(e.to.key,d);queue.push({node:e.to,edges:[...q.edges,e],nodes:[...q.nodes,e.to],metres:d});
  }
 }
 return{found,visited:seen.size,truncated};
}
function connections(v,a,b,bridge,bridgeId){
 if(!a||!b)return{reason:'actual original bridge graph corner missing',options:[],a:a??null,b:b??null};
 const through=v.edges(a).filter(e=>e.id===bridgeId&&sameNode(e.to,b));
 if(!through.length)return{reason:'exact declared bridge edge not bidirectionally connected in native graph',options:[],a,b};
 const left=armSearch(v,a,b,bridgeId,bridge.channel),right=armSearch(v,b,a,bridgeId,bridge.channel),options=[];
 for(const t of through)for(const A of left.found)for(const B of right.found){
  if(A.bank===B.bank||A.nodes.some(n=>B.nodes.some(q=>q.key===n.key)))continue;
  const out=joinParts([...A.edges.slice().reverse().map(e=>e.reverse),t.forward,...B.edges.map(e=>e.forward)]);
  const back=joinParts([...B.edges.slice().reverse().map(e=>e.reverse),t.reverse,...A.edges.map(e=>e.forward)]);
  if(!same(out[0],A.node.p)||!same(out.at(-1),B.node.p)||!same(back[0],B.node.p)||!same(back.at(-1),A.node.p))continue;
  const channelCross=pts=>pts.some((p,i)=>i&&finiteIntersection(pts[i-1],p,...bridge.channel));
  if(!channelCross(out)||!channelCross(back)||!v.check(out)||!v.check(back))continue;
  const aIDs=A.edges.map(e=>e.id),bIDs=B.edges.map(e=>e.id);
  options.push({left:A.node,right:B.node,leftBank:A.bank,rightBank:B.bank,leftGraphEdges:aIDs,rightGraphEdges:bIDs,bridgeId,
    forward:out,reverse:back,forwardM:dist(out),reverseM:dist(back),leftVisited:left.visited,rightVisited:right.visited,searchCapped:left.truncated||right.truncated});
 }
 options.sort((x,y)=>Math.max(x.forwardM,x.reverseM)-Math.max(y.forwardM,y.reverseM)||x.left.key-y.left.key||x.right.key-y.right.key);
 return{reason:options.length?null:'no opposite dry-bank pair on actual bounded adjacent graph roads',options,a,b,left:{dryCandidates:left.found.length,visited:left.visited,capped:left.truncated},right:{dryCandidates:right.found.length,visited:right.visited,capped:right.truncated}};
}
function layer(ground,admin,water,grid,bridge,side){
 const [i,j,axis]=bridge.edge,id=grid.streetId(i,j,axis);
 const v=graphVerifier(ground,admin,water,grid),a=v.node(i,j,axis?side:1,axis?1:side),b=v.node(i+1-axis,j+axis,axis?side:-1,axis?-1:side),road=ground.segment(i,j,axis);
 if(!road||road.id!==id||road.restrictions?.includes('closed')||road.restrictions?.includes('no-walk'))return{reason:'actual declared street segment absent or restricted',options:[],a,b,roadId:road?.id??null};
 return{...connections(v,a,b,bridge,id),roadId:id};
}
export function verifyBridgeBankConnections({originalGround,currentGround,admin,water,grid,bridge,originalRecordSHA,classification,eligibleSides}){
 ck(['native-corner-local-crossing-evidence','apron-local-crossing-only-not-corner-route'].includes(classification)&&Array.isArray(eligibleSides)&&eligibleSides.length&&eligibleSides.every(x=>x===-1||x===1),'only prior independently measured strict local crossing side');
 const sides=eligibleSides.map(side=>{
  const o=layer(originalGround,admin,water,grid,bridge,side),c=layer(currentGround,admin,water,grid,bridge,side);
  // Require same actual beyond-bridge junction/side and exact points in both layers; neither synthetic bank nor shifted original points qualify.
  let pair=null;for(const a of o.options){const z=c.options.find(b=>sameNode(a.left,b.left)&&sameNode(a.right,b.right)&&a.leftBank===b.leftBank&&a.rightBank===b.rightBank);if(z){pair={original:a,current:z};break;}}
  const {options:_,...op}=o,{options:__,...cp}=c;
  return{side,originalSummary:{...op,actualPositivePairs:o.options.length},currentSummary:{...cp,actualPositivePairs:c.options.length},sameOriginalBankEndpoints:!!pair,proof:pair,
   reason:pair?null:o.reason??c.reason??'actual original/current positive routes have no identical bank endpoint pair within source-only search bounds'};
 });
 return{originalRecordSHA,classification,sides,verifiedBothLayers:sides.some(s=>s.sameOriginalBankEndpoints),sourceOnly:true,mayActivate:false,actualSurfaceAuthority:null,actualTravel:null,generalRouteClearance:null};
}
export const bridgeBankSearchBudget=budget;
