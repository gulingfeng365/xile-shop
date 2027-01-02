// Local original road graph planning comparison, not new-water clearance.
const ck=(x,m)=>{if(!x)throw Error(m)},same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),key=e=>JSON.stringify(e.edge);
export function compareApproaches(rows,river,roadEnvelope){
 ck(rows.length===32&&river.origin?.length===2&&river.normal?.length===2,'wrong original local survey');
 const normal=p=>((p[0]-river.origin[0])*river.normal[0]+(p[1]-river.origin[1])*river.normal[1])/24;
 const range=([x,y,w,h])=>{const q=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]].map(normal);return[Math.min(...q),Math.max(...q)]};
 const all=rows.map(e=>{const envelope=roadEnvelope(e.edge),[min,max]=range(envelope);return{...e,envelope,projectedExtremaM:[min,max],classification:max<=-20?'west-dry-envelope':min>=20?'east-dry-envelope':max<=-15?'west-bank-contact':min>=15?'east-bank-contact':'wet-contact'}});
 const counts={};for(const e of all)counts[e.classification]=(counts[e.classification]??0)+1;
 const components=es=>{const map=new Map();for(const e of es){const a=e.points[0].join(','),b=e.points.at(-1).join(',');if(!map.has(a))map.set(a,new Set());if(!map.has(b))map.set(b,new Set());map.get(a).add(b);map.get(b).add(a)}const out=[],seen=new Set();for(const a of map.keys())if(!seen.has(a)){const nodes=[a];seen.add(a);for(let i=0;i<nodes.length;i++)for(const b of map.get(nodes[i]))if(!seen.has(b)){seen.add(b);nodes.push(b)}out.push(nodes.sort())}return out.sort((a,b)=>b.length-a.length)};
 const dry=all.filter(e=>e.classification.endsWith('dry-envelope')),west="8029980,8324360",far="8032500,8324360",bridge=[[9559,11561,0],[9560,11561,0]],opts=[["upper-east-direct",[[9561,11561,0]]],["upper-south-bank",[[9561,11561,1],[9561,11562,1]]]];
 const options=opts.map(([name,e])=>{const edgeRows=e.map(q=>all.find(x=>key(x)===JSON.stringify(q)));ck(edgeRows.every(Boolean),'missing old approach');const graph=components([...dry,...all.filter(x=>[...bridge,...e].some(q=>JSON.stringify(q)===key(x)))]),target=graph.find(q=>q.includes(west));return{name,edgeRows:edgeRows.map(q=>({edge:q.edge,id:q.id,classification:q.classification,lengthM:Math.hypot(q.points[1][0]-q.points[0][0],q.points[1][1]-q.points[0][1])/24,extrema:q.projectedExtremaM})),conditionalCrossBankComponentNodes:target.length,eastFarConnected:target.includes(far),requiresOwner:true,selected:false}});
 return{all,counts,oldComponents:components(all),dryComponents:components(dry),options};
}
