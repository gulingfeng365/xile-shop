// Exact source composition for current R873 city and shell. The crossing
// wait patch from R873 remains untouched; only anonymous model label, safe
// dedup and cache imports change. No public gameplay authority.
const one=(s,a,b)=>{if(s.split(a).length!==2)throw Error('unique asset patch anchor '+a.slice(0,80));return s.replace(a,b)};
function tag(s,n){const hits=[...s.matchAll(new RegExp(n.replace('.','\\.')+'\\?v=[^"\\x27]+','g'))];if(hits.length!==1||hits[0][0].includes('-xlrt-anonymous-model-v1'))throw Error('cache pin');return one(s,hits[0][0],hits[0][0]+'-xlrt-anonymous-model-v1')}
export function composeAnonymousCityAssets(city,shell){
 city=one(city,"crowd.some(p=>p.id===q.registeredCid||p.cid===q.registeredCid||p.registeredCid===q.registeredCid||Math.hypot(q.x-p.x,q.y-p.y)<20)","crowd.some(p=>(q.anonymousModel!==true&&(p.id===q.registeredCid||p.cid===q.registeredCid||p.registeredCid===q.registeredCid))||Math.hypot(q.x-p.x,q.y-p.y)<20)");
 city=one(city,"ctx.fillText((q.waiting?'日程推演 · 等候 ':'日程推演 · 步行 ')+q.ordinal,0,-47);","ctx.fillText(q.anonymousModel===true?(q.waiting?'匿名模型 · 等候':'匿名模型 · 步行'):(q.waiting?'日程推演 · 等候 ':'日程推演 · 步行 ')+q.ordinal,0,-47);");
 return {city:tag(city,'city2d-formal-local-scene-overlay.js'),shell:tag(shell,'city2d.js')}
}
