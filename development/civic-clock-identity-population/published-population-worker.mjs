
const common={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'same-origin','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"};
const html=x=>String(x).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const fmt=new Intl.NumberFormat('zh-CN');
const wrap=(body,type,status=200)=>new Response(body,{status,headers:{...common,'content-type':type}});
const sql=`SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now') observed_utc,
 p.baseline,p.births,p.reentries,p.external_arrivals,p.departures,p.resident_deaths,p.deaths_outside,p.verified_resident_npc,p.scope,
 w.world_ms,w.revision AS clock_revision,w.paused,w.rate
 FROM xile_civic_resident_population p JOIN xile_world_now w USING(revision) WHERE p.world_ms=w.world_ms`;
export function present(row){
 const keys=['baseline','births','reentries','external_arrivals','departures','resident_deaths','deaths_outside','verified_resident_npc'];
 if(!row||![0,1].includes(row.paused)||!Number.isSafeInteger(row.world_ms)||!Number.isSafeInteger(row.clock_revision)||!Number.isFinite(row.rate)||row.rate<0||row.scope!=='verified-fictional-ledgers-only'||keys.some(k=>!Number.isSafeInteger(row[k])||row[k]<0)
   ||row.baseline+row.births+row.reentries+row.external_arrivals-row.departures-row.resident_deaths!==row.verified_resident_npc||!Number.isFinite(Date.parse(row.observed_utc)))return null;
 return {scope:'游戏内已核实的 NPC 常住人口',observedAt:row.observed_utc,baseline:row.baseline,births:row.births,
  inMoves:row.reentries+row.external_arrivals,externalArrivals:row.external_arrivals,reentries:row.reentries,
  outMoves:row.departures,deaths:row.resident_deaths,deathsOutside:row.deaths_outside,worldClock:{paused:row.paused===1,effectiveRate:row.paused?0:row.rate,revision:row.clock_revision,worldAt:new Date(row.world_ms).toISOString()},residents:row.verified_resident_npc,eligibleVoters:false};
}
function render(p){
 const row=(name,k)=>'<tr><th scope="row">'+html(name)+'</th><td>'+fmt.format(p[k])+'</td></tr>';
 return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>常住人口账｜原耽国</title><style>body{font:1rem/1.55 system-ui,sans-serif;max-width:48rem;margin:2rem auto;padding:0 1rem;color:#233428}a{color:#145636}table{border-collapse:collapse;width:100%;margin:1rem 0}th,td{text-align:left;border-bottom:1px solid #d5e1d2;padding:.55rem}.num{font-size:1.7rem}</style><nav><a href="/territories">全国政区表</a> · <a href="/city-hall">市政厅</a></nav><main><h1>常住人口账</h1><p>游戏内已核实的 NPC 常住人口：<strong class="num">'+fmt.format(p.residents)+'</strong> 人</p><table><caption>已入账变动</caption><tbody>'+
 row('基准人口','baseline')+row('出生','births')+row('首次迁入','externalArrivals')+row('返迁','reentries')+row('迁出','outMoves')+row('常住居民死亡','deaths')+row('离境期间死亡（不重复扣减）','deathsOutside')+
 '</tbody></table><p>'+(p.worldClock.paused?'世界时间暂停：人口统计只显示已入账记录，不会因时间流逝增加事件。':'人口统计随已核实事件入账更新。')+'</p><p>只统计已经核实并入账的事件；这里的人口不是选民数，也不是当前投票人数。</p><p><a href="/api/world/resident-population">公开统计数据（JSON）</a></p><p>采样时间：'+html(p.observedAt)+'</p></main></html>';
}
export default {async fetch(request,env){
 const u=new URL(request.url),json=u.pathname==='/api/world/resident-population';
 if(!json&&u.pathname!=='/population')return new Response(null,{status:404,headers:common});
 if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{...common,allow:'GET, HEAD'}});
 const type=json?'application/json; charset=utf-8':'text/html; charset=utf-8';
 try{const v=present(await env.WORLD.prepare(sql).first());if(!v)throw Error('not verified');return wrap(request.method==='HEAD'?null:json?JSON.stringify(v):render(v),type);}
 catch{return wrap(request.method==='HEAD'?null:json?'{"error":"尚未取得已核实的人口统计"}':'<!doctype html><meta charset="utf-8"><h1>尚未取得已核实的人口统计</h1>',type,503);}
}};
